#!/usr/bin/env python3
"""
Extracts the iOS system fonts from the newest installed iOS 18.x simulator runtime (the runtime the UIKit probe
measures), for viewing and measuring locally:

  apple-assets/fonts/*.woff2        one variable font per design and style (git-ignored: Apple's fonts never go to
                                    GitHub, which runs on the open fallback, scripts/fonts/fallback.py)
  apple-assets/fonts.register.ts    registers them with the kit (registerSystemFonts); dev entry points load every
                                    apple-assets/*.register.ts
  src/tokens/generated/fonts.ts     the measured numbers the kit needs either way: axis ranges, the coordinates of each
                                    named instance, and each font's 'trak' table (committed)

UIKit varies weight and optical size, so those axes stay variable. The axes it leaves at their defaults (width,
grade) are pinned, which also keeps the files small. The 'trak' table is dropped from the web fonts: CoreText applies
it to every font, WebKit does for web fonts but Chromium doesn't, so the kit applies the same values as letter-spacing
(trackingFor in src/tokens/typography.ts) in every engine.

  npm run fonts:extract            (needs Xcode with an iOS 18.x simulator runtime, and Python with fontTools + brotli:
                                    pip install fonttools brotli)
"""
import io
import json
import os
import struct
import subprocess
import sys

try:
    from fontTools.ttLib import TTFont
    from fontTools.varLib import instancer
except ImportError:
    sys.exit('fontTools is missing: pip install fonttools brotli')

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
OUT_FONTS = os.path.join(ROOT, 'apple-assets', 'fonts')
OUT_REGISTER = os.path.join(ROOT, 'apple-assets', 'fonts.register.ts')
OUT_TS = os.path.join(ROOT, 'src', 'tokens', 'generated', 'fonts.ts')

# family (CSS) → style → (path under the runtime's System/Library/Fonts, output file, axes to pin)
FACES = {
    'SF UI': {
        'normal': ('Core/SFUI.ttf', 'SFUI.woff2', {'wdth': 100, 'GRAD': 400}),
        # YAXS stays variable: UIKit's medium, semibold and bold italics move it (436, 419.2, 430).
        'italic': ('Core/SFUIItalic.ttf', 'SFUIItalic.woff2', {}),
    },
    'SF UI Rounded': {
        'normal': ('CoreUI/SFUIRounded.ttf', 'SFUIRounded.woff2', {'GRAD': 400}),
    },
    'SF UI Mono': {
        'normal': ('Core/SFUIMono.ttf', 'SFUIMono.woff2', {}),
        'italic': ('Core/SFUIMonoItalic.ttf', 'SFUIMonoItalic.woff2', {}),
    },
    'SF UI Serif': {
        'normal': ('Core/NewYork.ttf', 'NewYork.woff2', {'GRAD': 0}),
        'italic': ('Core/NewYorkItalic.ttf', 'NewYorkItalic.woff2', {'GRAD': 0}),
    },
}
# Tables the browser doesn't use (Apple's merge hints, metadata) and 'trak' (see above).
DROP = ['MERG', 'meta', 'trak']


def runtime_root():
    out = subprocess.check_output(['xcrun', 'simctl', 'list', 'runtimes', '-j'])
    rts = [r for r in json.loads(out)['runtimes']
           if r.get('platform') == 'iOS' and r['version'].startswith('18.') and r.get('isAvailable') and r.get('runtimeRoot')]
    if not rts:
        sys.exit('No iOS 18.x simulator runtime installed (xcrun simctl runtime add <dmg>).')
    rt = sorted(rts, key=lambda r: [int(x) for x in r['version'].split('.')])[-1]
    return rt, os.path.join(rt['runtimeRoot'], 'System', 'Library', 'Fonts')


def trak(font):
    """Track 0 of the horizontal 'trak' table: {point size: tracking in font units}. CoreText interpolates the units
    linearly between sizes, truncates toward zero, and scales by size / unitsPerEm (see trackingFor in
    src/tokens/typography.ts)."""
    if 'trak' not in font:
        return None
    data = font.getTableData('trak')
    u16 = lambda o: struct.unpack('>H', data[o:o + 2])[0]
    u32 = lambda o: struct.unpack('>I', data[o:o + 4])[0]
    fixed = lambda o: struct.unpack('>i', data[o:o + 4])[0] / 65536
    fword = lambda o: struct.unpack('>h', data[o:o + 2])[0]
    horiz = u16(6)
    if not horiz:
        return None
    n_tracks, n_sizes, size_offset = u16(horiz), u16(horiz + 2), u32(horiz + 4)
    sizes = [fixed(size_offset + i * 4) for i in range(n_sizes)]
    for t in range(n_tracks):
        entry = horiz + 8 + t * 8
        if fixed(entry) != 0:
            continue
        values = u16(entry + 6)
        return {round(s, 3): fword(values + i * 2) for i, s in enumerate(sizes)}
    return None


def main():
    rt, fonts_dir = runtime_root()
    os.makedirs(OUT_FONTS, exist_ok=True)
    meta = {'runtime': f"iOS {rt['version']} ({rt.get('buildversion', '')})".replace(' ()', ''), 'families': {}}
    for family, styles in FACES.items():
        fam = meta['families'].setdefault(family, {})
        for style, (src, out_name, pin) in styles.items():
            path = os.path.join(fonts_dir, src)
            font = TTFont(path)
            fvar = font['fvar']
            axes = {a.axisTag: [a.minValue, a.defaultValue, a.maxValue] for a in fvar.axes}
            names = font['name']
            instances = {}
            for inst in fvar.instances:
                label = names.getDebugName(inst.subfamilyNameID) or ''
                # Grade (G1–G4) and width variants of the same weight share its wght.
                if any(g in label for g in (' G1', ' G2', ' G3', ' G4', 'G1', 'G2', 'G3', 'G4')):
                    continue
                if 'wdth' in inst.coordinates and inst.coordinates['wdth'] != 100:
                    continue
                # The coordinates CoreText applies for the weight (opsz follows the point size; pinned axes are fixed).
                instances[label] = {k: round(v, 3) for k, v in inst.coordinates.items() if k not in ('opsz', 'wdth', 'GRAD')}
            tracking = trak(font)
            upem = font['head'].unitsPerEm
            pin = {k: v for k, v in pin.items() if k in axes}
            if pin:
                font = instancer.instantiateVariableFont(font, pin, inplace=False)
            for t in DROP:
                if t in font:
                    del font[t]
            font.flavor = 'woff2'
            buf = io.BytesIO()
            font.save(buf)
            with open(os.path.join(OUT_FONTS, out_name), 'wb') as f:
                f.write(buf.getvalue())
            kept = {k: v for k, v in axes.items() if k not in pin}
            fam[style] = {
                'file': out_name, 'source': src, 'axes': kept, 'pinned': pin,
                'instances': instances, 'unitsPerEm': upem, 'tracking': tracking, 'bytes': len(buf.getvalue()),
            }
            print(f"{family:14} {style:6} {out_name:22} {len(buf.getvalue()) / 1024:7.0f} KB  axes {list(kept)}  pinned {pin}")

    body = json.dumps(meta, indent=2, ensure_ascii=False)
    with open(OUT_TS, 'w') as f:
        f.write('// AUTO-GENERATED by scripts/fonts/extract.py from the iOS simulator runtime. Do not edit.\n')
        f.write(f'const fonts = {body} as const;\nexport default fonts;\n')
    print(f'wrote {os.path.relpath(OUT_TS, ROOT)}')

    # The register module: literal `new URL(…, import.meta.url)` calls, so Vite serves and bundles the files.
    lines = []
    for family, styles in FACES.items():
        urls = ', '.join(f"{style}: new URL('./fonts/{out}', import.meta.url).href" for style, (_, out, _) in styles.items())
        lines.append(f"  '{family}': {{ {urls} }},")
    with open(OUT_REGISTER, 'w') as f:
        f.write('// AUTO-GENERATED by scripts/fonts/extract.py. Git-ignored: Apple\'s fonts stay on this machine.\n')
        f.write("import { registerSystemFonts } from '../src/foundation/system-fonts.js';\n\n")
        f.write('registerSystemFonts({\n' + '\n'.join(lines) + '\n});\n')
    print(f'wrote {os.path.relpath(OUT_REGISTER, ROOT)}')


if __name__ == '__main__':
    main()
