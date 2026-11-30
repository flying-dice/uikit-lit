#!/usr/bin/env python3
"""Captures the UIKit parity screenshot set described by manifest.json.

    python3 examples/projects/parity/uikit/capture.py [--devices iphone,ipad] [--variants light-default,...]
                                                      [--states id,id] [--skip-build]

For each device (in parallel) and variant (in turn), it sets the simulator's appearance with `xcrun simctl ui`, holding
the text size and Increase Contrast at iOS's defaults (the web kit has neither), then runs UITests/ParityCaptureUITests.swift. That test launches the app once per
state with the state's route, performs its actions, and signals through a sync directory; this script takes each
screenshot with `xcrun simctl io <udid> screenshot` into <device>/<variant>/<id>.png and records anything it
couldn't reach in report.json. Next to each PNG goes <id>.json, the test's export of every visible element's
frame (for the 1 pt anchor comparison). A PNG is only rewritten when its pixels change above the home indicator,
which dims and brightens on its own between captures.

Simulators are found by name ("Projects iPhone", "Projects iPad"; see --iphone / --ipad). The status bar is
overridden to Sunday 29 November 2026, 09:41 with full bars: the web capture's clock. The time is passed as an ISO
date so the iPad status bar's date is pinned too, rather than following the day the capture runs.
"""
import argparse
import json
import os
import shutil
import subprocess
import sys
import tempfile
import struct
import threading
import time
import zlib
from datetime import datetime, timezone
from pathlib import Path

HERE = Path(__file__).resolve().parent
APP = HERE.parent.parent / 'uikit'
MANIFEST = json.loads((HERE / 'manifest.json').read_text())
# simctl only takes the time as an ISO date with fractional seconds and a Z; anything else is rejected.
STATUS_BAR = ['--time', '2026-11-29T09:41:00.000Z', '--batteryState', 'charged', '--batteryLevel', '100', '--wifiBars', '3',
              '--cellularBars', '4']
DEFAULT_VARIANTS = list(MANIFEST['variants'])
lock = threading.Lock()


def log(device, message):
    with lock:
        print(f'[{device}] {message}', flush=True)


def simctl(*args, check=False):
    return subprocess.run(['xcrun', 'simctl', *args], capture_output=True, text=True, check=check)


def recompress(path):
    """Re-deflates a PNG's image data at zlib level 9: lossless, and about a third smaller than simctl's output."""
    data = path.read_bytes()
    chunks, position, image = [], 8, b''
    while position < len(data):
        length, kind = struct.unpack('>I4s', data[position:position + 8])
        body = data[position + 8:position + 8 + length]
        if kind == b'IDAT':
            if not image:
                chunks.append((b'IDAT', None))
            image += body
        else:
            chunks.append((kind, body))
        position += 12 + length
    packed = zlib.compress(zlib.decompress(image), 9)
    if len(packed) >= len(image):
        return
    output = bytearray(data[:8])
    for kind, body in chunks:
        body = packed if body is None else body
        output += struct.pack('>I', len(body)) + kind + body + struct.pack('>I', zlib.crc32(kind + body) & 0xffffffff)
    path.write_bytes(bytes(output))


def pixels(path):
    """The PNG's header and decompressed image data, to tell whether two screenshots differ."""
    data = path.read_bytes()
    header, image, position = b'', b'', 8
    while position < len(data):
        length, kind = struct.unpack('>I4s', data[position:position + 8])
        body = data[position + 8:position + 8 + length]
        if kind == b'IHDR':
            header = body
        elif kind == b'IDAT':
            image += body
        position += 12 + length
    return header, zlib.decompress(image)


HOME_INDICATOR_BAND = 21  # points at the bottom of the screen


def same_screenshot(old, new, scale):
    """True when the screenshots match everywhere above the home indicator band.

    PNG filters make a scanline's bytes depend on the row above, so once one row differs the rest may too; but the
    first differing row is exact. If it lies in the bottom band, so does every difference.
    """
    old_header, old_image = pixels(old)
    new_header, new_image = pixels(new)
    if old_header != new_header:
        return False
    width, height, depth, colour = struct.unpack('>IIBB', old_header[:10])
    channels = {0: 1, 2: 3, 3: 1, 4: 2, 6: 4}[colour]
    stride = 1 + (width * channels * depth + 7) // 8
    band_start = height - round(HOME_INDICATOR_BAND * scale)
    for row in range(height):
        start = row * stride
        if old_image[start:start + stride] != new_image[start:start + stride]:
            return row >= band_start
    return True


def find_udid(name):
    devices = json.loads(simctl('list', 'devices', '-j', check=True).stdout)['devices']
    for runtime, entries in devices.items():
        for entry in entries:
            if entry['name'] == name and entry.get('isAvailable', True):
                return entry['udid']
    sys.exit(f'no simulator named "{name}"')


def states_for(device, variant):
    """The manifest's states for one device and variant, with that device's overrides applied."""
    result = []
    for state in MANIFEST['states']:
        if device not in state['devices']:
            continue
        merged = {key: state[key] for key in ('id', 'route', 'sidebar', 'wait', 'actions') if key in state}
        merged.update({key: value for key, value in state.get(device, {}).items() if key != 'description'})
        result.append(merged)
    return result


def build(device):
    derived = APP / 'build' / f'parity-{device}'
    log(device, 'building for testing')
    result = subprocess.run(['xcodebuild', '-project', 'Projects.xcodeproj', '-scheme', 'Projects', '-sdk', 'iphonesimulator',
                             '-destination', 'generic/platform=iOS Simulator', '-derivedDataPath', str(derived),
                             'build-for-testing'], cwd=APP, capture_output=True, text=True)
    if result.returncode != 0:
        sys.exit(f'[{device}] build failed:\n' + '\n'.join(line for line in result.stdout.splitlines() if 'error:' in line))
    return derived


def capture_variant(device, udid, derived, variant, states, out_dir):
    settings = MANIFEST['variants'][variant]
    simctl('ui', udid, 'appearance', settings['appearance'])
    simctl('ui', udid, 'content_size', 'large')
    simctl('ui', udid, 'increase_contrast', 'disabled')
    target = out_dir / device / variant
    target.mkdir(parents=True, exist_ok=True)
    scale = MANIFEST['devices'][device]['scale']
    sync = Path(tempfile.mkdtemp(prefix=f'parity-{device}-'))
    states_file = sync / 'states.json'
    states_file.write_text(json.dumps(states))
    environment = dict(os.environ, TEST_RUNNER_PARITY_STATES=str(states_file), TEST_RUNNER_PARITY_SYNC_DIR=str(sync),
                       TEST_RUNNER_PARITY_ARGUMENTS=json.dumps(MANIFEST['launch']['fixedArguments']))
    with open(sync / 'xcodebuild.log', 'w') as output:
        process = subprocess.Popen(['xcodebuild', '-project', 'Projects.xcodeproj', '-scheme', 'Projects', '-sdk',
                                    'iphonesimulator', '-destination', f'platform=iOS Simulator,id={udid}',
                                    '-derivedDataPath', str(derived),
                                    '-only-testing:ProjectsUITests/ParityCaptureUITests/testCaptureStates',
                                    'test-without-building'], cwd=APP, env=environment, stdout=output,
                                   stderr=subprocess.STDOUT)
    captured, failed, handled, changed = [], {}, set(), []
    while True:
        running = process.poll() is None
        for marker in sorted(sync.glob('*.ready')) + sorted(sync.glob('*.failed')):
            state_id, kind = marker.stem, marker.suffix
            if (state_id, kind) in handled:
                continue
            handled.add((state_id, kind))
            if kind == '.failed':
                failed[state_id] = marker.read_text()
                log(device, f'{variant} {state_id}: not captured ({failed[state_id]})')
                continue
            delay = float(marker.read_text() or 0)
            if delay:
                time.sleep(delay)
            fresh, existing = sync / f'{state_id}.png', target / f'{state_id}.png'
            shot = simctl('io', udid, 'screenshot', str(fresh))
            if shot.returncode == 0:
                captured.append(state_id)
                if existing.exists() and same_screenshot(existing, fresh, scale):
                    fresh.unlink()
                else:
                    if existing.exists():
                        changed.append(state_id)
                    recompress(fresh)
                    shutil.move(str(fresh), str(existing))
            else:
                failed[state_id] = 'screenshot failed'
            (sync / f'{state_id}.done').touch()
            frames = sync / f'{state_id}.json'
            for _ in range(50):  # written before .ready; allow for a slow file system
                if frames.exists():
                    break
                time.sleep(0.1)
            if frames.exists():
                shutil.move(str(frames), str(target / f'{state_id}.json'))
            else:  # never leave the previous run's frames next to a new screenshot
                (target / f'{state_id}.json').unlink(missing_ok=True)
        if not running:
            break
        time.sleep(0.2)
    for state in states:
        if state['id'] not in captured and state['id'] not in failed:
            failed[state['id']] = 'test runner ended before the state'
    log(device, f'{variant}: {len(captured)} captured, {len(failed)} not captured, '
                f'{len(changed)} screenshots changed' + (f' ({", ".join(changed)})' if changed else ''))
    if any(reason.startswith('test runner ended') for reason in failed.values()):
        log(device, f'{variant}: the test runner ended early; its log is {sync / "xcodebuild.log"}')
    else:
        shutil.rmtree(sync, ignore_errors=True)
    return {'captured': len(captured), 'notCaptured': failed, 'changedScreenshots': changed}


def run_device(device, name, variants, only, out_dir, skip_build, report):
    udid = find_udid(name)
    simctl('boot', udid)
    simctl('bootstatus', udid, '-b')
    simctl('status_bar', udid, 'override', *STATUS_BAR, check=True)
    derived = APP / 'build' / f'parity-{device}' if skip_build else build(device)
    for variant in variants:
        states = [state for state in states_for(device, variant) if not only or state['id'] in only]
        if not states:
            continue
        log(device, f'{variant}: {len(states)} states')
        result = capture_variant(device, udid, derived, variant, states, out_dir)
        with lock:
            report.setdefault(device, {})[variant] = result
    simctl('ui', udid, 'appearance', 'light')
    simctl('ui', udid, 'content_size', 'large')
    simctl('ui', udid, 'increase_contrast', 'disabled')


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument('--devices', default='iphone,ipad')
    parser.add_argument('--variants', default=','.join(DEFAULT_VARIANTS))
    parser.add_argument('--states', default='')
    parser.add_argument('--iphone', default='Projects iPhone', help='simulator name for the iPhone')
    parser.add_argument('--ipad', default='Projects iPad', help='simulator name for the iPad')
    parser.add_argument('--out', default=str(HERE))
    parser.add_argument('--skip-build', action='store_true')
    parser.add_argument('--recompress-only', action='store_true', help='recompress the existing screenshots and exit')
    args = parser.parse_args()
    if args.recompress_only:
        for path in sorted(Path(args.out).glob('*/*/*.png')):
            recompress(path)
        return
    out_dir = Path(args.out)
    only = set(filter(None, args.states.split(',')))
    variants = [variant for variant in args.variants.split(',') if variant]
    subprocess.run(['xcodegen', 'generate'], cwd=APP, capture_output=True, check=True)
    report_path = out_dir / 'report.json'
    previous = json.loads(report_path.read_text()) if report_path.exists() else {}
    report = {}
    names = {'iphone': args.iphone, 'ipad': args.ipad}
    threads = [threading.Thread(target=run_device, args=(device, names[device], variants, only, out_dir, args.skip_build, report))
               for device in args.devices.split(',')]
    for thread in threads:
        thread.start()
    for thread in threads:
        thread.join()
    # Merge into the previous report, so partial runs (one device, some states) update it in place. Variants that
    # have left the manifest are dropped.
    devices = {device: {variant: entry for variant, entry in variants_result.items() if variant in MANIFEST['variants']}
               for device, variants_result in previous.get('devices', {}).items()}
    for device, variants_result in report.items():
        for variant, result in variants_result.items():
            entry = devices.setdefault(device, {}).setdefault(variant, {'captured': 0, 'notCaptured': {}})
            if only:
                entry['notCaptured'] = {key: value for key, value in entry['notCaptured'].items() if key not in only}
                entry['notCaptured'].update(result['notCaptured'])
            else:
                entry.update(result)
            folder = out_dir / device / variant
            entry['captured'] = len(list(folder.glob('*.png'))) if folder.exists() else 0
            entry['frames'] = len(list(folder.glob('*.json'))) if folder.exists() else 0
    total = sum(entry['captured'] for variants_result in devices.values() for entry in variants_result.values())
    report_path.write_text(json.dumps({'generated': datetime.now(timezone.utc).strftime('%Y-%m-%dT%H:%M:%SZ'),
                                       'total': total, 'devices': devices}, indent=2) + '\n')
    print(f'{total} screenshots; report in {report_path}')


if __name__ == '__main__':
    main()
