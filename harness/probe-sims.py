"""Print PAD=/PHONE=/RUNTIME_VERSION= for the newest iOS 18.x runtime, creating probe-pad / probe-phone if needed."""
import json
import subprocess
import sys


def j(*a):
    return json.loads(subprocess.check_output(['xcrun', 'simctl', 'list', *a, '-j']))


rts = [r for r in j('runtimes')['runtimes'] if r['platform'] == 'iOS' and r['version'].startswith('18.') and r['isAvailable']]
if not rts:
    sys.exit('no iOS 18.x runtime installed')
rt = sorted(rts, key=lambda r: [int(x) for x in r['version'].split('.')])[-1]
types = {t['name']: t['identifier'] for t in j('devicetypes')['devicetypes']}
devs = j('devices')['devices'].get(rt['identifier'], [])


def get(name, *tnames):
    for d in devs:
        if d['name'] == name and d['isAvailable']:
            return d['udid']
    for n in tnames:
        if n in types:
            return subprocess.check_output(['xcrun', 'simctl', 'create', name, types[n], rt['identifier']]).decode().strip()
    sys.exit('no device type among %s' % (tnames,))


print('PAD=%s' % get('probe-pad', 'iPad Pro 13-inch (M4)', 'iPad Pro (12.9-inch) (6th generation)'))
print('PHONE=%s' % get('probe-phone', 'iPhone 16 Pro', 'iPhone 15 Pro'))
print('RUNTIME_VERSION=%s' % rt['version'])
