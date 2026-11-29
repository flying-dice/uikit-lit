#!/usr/bin/env python3
"""
The kit's open fallback for the iOS system fonts: what GitHub (CI, the Pages Storybook) and anyone without the real
fonts renders with. Apple's fonts stay local (scripts/fonts/extract.py → apple-assets/, git-ignored).

  python3 scripts/fonts/fallback.py fetch    download the candidates (SIL OFL 1.1) into scripts/fonts/.cache/
  tsx scripts/fonts/fit-fallback.ts          measure them against the real fonts → scripts/fonts/fallback-fit.json
  python3 scripts/fonts/fallback.py build    build src/assets/fonts/ and src/tokens/generated/fallback-fonts.ts

`npm run fonts:fallback` runs all three. The build:
  - renames each font to a family the kit owns ("UIKit Text", …), as the OFL asks of modified versions;
  - remaps its wght axis (fvar + avar) so the kit's CSS weights, which are SF's wght values, land on the candidate
    weight whose strokes match SF's (the fit's ink match);
  - keeps opsz variable; subsets to Latin, Greek and Cyrillic;
  - writes the @font-face numbers: size-adjust, and ascent / descent / line-gap overrides that put the line box and
    baseline where SF's are (size-adjust scales the overrides too, so they are divided by it).
"""
import json
import os
import shutil
import sys
import urllib.parse
import urllib.request

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
CACHE = os.path.join(ROOT, 'scripts', 'fonts', '.cache')
FIT = os.path.join(ROOT, 'scripts', 'fonts', 'fallback-fit.json')
OUT = os.path.join(ROOT, 'src', 'assets', 'fonts')
OUT_TS = os.path.join(ROOT, 'src', 'tokens', 'generated', 'fallback-fonts.ts')
BASE = 'https://raw.githubusercontent.com/google/fonts/main/ofl/'

# candidate file → (google/fonts directory, its italic, licence name)
SOURCES = {
    'Inter[opsz,wght].ttf': ('inter', 'Inter-Italic[opsz,wght].ttf', 'Inter'),
    'Nunito[wght].ttf': ('nunito', None, 'Nunito'),  # UIKit draws rounded italics upright: no italic needed
    'RobotoMono[wght].ttf': ('robotomono', 'RobotoMono-Italic[wght].ttf', 'Roboto Mono'),
    'JetBrainsMono[wght].ttf': ('jetbrainsmono', 'JetBrainsMono-Italic[wght].ttf', 'JetBrains Mono'),
    'SourceSerif4[opsz,wght].ttf': ('sourceserif4', 'SourceSerif4-Italic[opsz,wght].ttf', 'Source Serif 4'),
}
# design → (CSS family, file stem)
FAMILIES = {
    'default': ('UIKit Text', 'UIKitText'),
    'rounded': ('UIKit Rounded', 'UIKitRounded'),
    'monospaced': ('UIKit Mono', 'UIKitMono'),
    'serif': ('UIKit Serif', 'UIKitSerif'),
}
# SF's hhea, the line box UIKit lays text out in (all four designs share it).
SF_ASCENT, SF_DESCENT, SF_LINE_GAP = 1950 / 2048, 494 / 2048, 0
UNICODES = [*range(0x20, 0x7F), *range(0xA0, 0x250), *range(0x370, 0x400), *range(0x400, 0x530), *range(0x1E00, 0x1F00),
            *range(0x2000, 0x2070), *range(0x20A0, 0x20C1), *range(0x2100, 0x2190), *range(0x2190, 0x2200),
            *range(0x2200, 0x2300), 0x25CF, 0x25CB, 0x2713, 0xFEFF, 0xFFFD]


def fetch():
    os.makedirs(CACHE, exist_ok=True)
    for upright, (folder, italic, _) in SOURCES.items():
        for f in [upright, italic, 'OFL.txt']:
            if not f:
                continue
            dest = os.path.join(CACHE, f if f != 'OFL.txt' else f'{folder}-OFL.txt')
            if os.path.exists(dest):
                continue
            with urllib.request.urlopen(BASE + folder + '/' + urllib.parse.quote(f)) as r, open(dest, 'wb') as w:
                w.write(r.read())
            print('fetched', os.path.relpath(dest, ROOT))


def normalize(v, lo, default, hi):
    if v < default:
        return -(default - v) / (default - lo) if default > lo else -1.0
    return (v - default) / (hi - default) if hi > default else 0.0


def piecewise(segments, v):
    """Apply an avar segment map (sorted (from, to) pairs) to a normalized value."""
    pts = sorted(segments.items())
    if v <= pts[0][0]:
        return pts[0][1]
    for (a, fa), (b, fb) in zip(pts, pts[1:]):
        if v <= b:
            return fa + (fb - fa) * (v - a) / (b - a) if b > a else fb
    return pts[-1][1]


def remap_wght(font, points):
    """Make CSS weight u render the candidate at wght t for each (u, t) in points (linear between them)."""
    from fontTools.ttLib import newTable
    fvar = font['fvar']
    axis = next(a for a in fvar.axes if a.axisTag == 'wght')
    lo, default, hi = axis.minValue, axis.defaultValue, axis.maxValue
    pts = sorted({**{1.0: lo, 1000.0: hi}, **{float(u): min(max(float(t), lo), hi) for u, t in points}}.items())
    for (u0, t0), (u1, t1) in zip(pts, pts[1:]):
        if t1 < t0:
            raise ValueError(f'weight map must be monotonic: {pts}')

    def target(u):
        for (u0, t0), (u1, t1) in zip(pts, pts[1:]):
            if u <= u1:
                return t0 + (t1 - t0) * (u - u0) / (u1 - u0)
        return pts[-1][1]
    # The CSS weight that renders the font's default outlines becomes the new default (normalized 0 must stay 0).
    new_default = None
    for (u0, t0), (u1, t1) in zip(pts, pts[1:]):
        if t0 <= default <= t1:
            new_default = u0 if t1 == t0 else u0 + (default - t0) / (t1 - t0) * (u1 - u0)
            if t1 > default or t0 == default:
                break
    old = font['avar'].segments.get('wght') if 'avar' in font else None
    seg = {-1.0: -1.0, 0.0: 0.0, 1.0: 1.0}
    samples = sorted(set([u for u, _ in pts] + list(range(1, 1001, 5))))
    for u in samples:
        n_new = normalize(u, 1.0, new_default, 1000.0)
        if n_new in (-1.0, 0.0, 1.0):
            continue
        n = normalize(target(u), lo, default, hi)
        seg[round(n_new, 6)] = round(piecewise(old, n) if old else n, 6)
    axis.minValue, axis.defaultValue, axis.maxValue = 1.0, new_default, 1000.0
    # Named instances and STAT stay: CoreText (WebKit) ignores the wght axis of a font that has neither.
    avar = font['avar'] if 'avar' in font else newTable('avar')
    if not hasattr(avar, 'segments'):
        avar.segments = {}
    for a in fvar.axes:
        avar.segments.setdefault(a.axisTag, {-1.0: -1.0, 0.0: 0.0, 1.0: 1.0})
    avar.segments['wght'] = dict(sorted(seg.items()))
    font['avar'] = avar
    return new_default


def rename(font, family, style, source):
    name = font['name']
    ps = family.replace(' ', '') + '-' + style.replace(' ', '')
    keep = {0, 7, 8, 9, 11, 12, 13, 14}
    # IDs 256+ name the fvar instances and STAT values, which must survive (see remap_wght).
    name.names = [r for r in name.names if r.nameID in keep or r.nameID >= 256]
    for nid, value in {1: family, 2: style, 3: f'{ps};uikit-lit', 4: f'{family} {style}', 6: ps, 16: family, 17: style,
                       25: family.replace(' ', ''),
                       10: f'Modified from {source} (SIL Open Font License 1.1) for uikit-lit: renamed, wght axis remapped to SF weights, subset.'}.items():
        name.setName(value, nid, 3, 1, 0x409)


def build():
    from fontTools.ttLib import TTFont
    from fontTools import subset
    fit = json.load(open(FIT))
    os.makedirs(OUT, exist_ok=True)
    for f in os.listdir(OUT):
        os.remove(os.path.join(OUT, f))
    meta = {'measured': fit.get('measured'), 'families': {}}
    for design, (family, stem) in FAMILIES.items():
        d = fit[design]
        upright = d['normal']['source']
        folder, _, licence_name = SOURCES[upright]
        faces = {}
        for style in ('normal', 'italic'):
            face_fit = d.get(style)
            if not face_fit:
                continue
            src = face_fit['source']
            k = face_fit['sizeAdjust']
            points = sorted({v['sf']: v['wght'] for v in face_fit['weights'].values()}.items())
            font = TTFont(os.path.join(CACHE, src))
            new_default = remap_wght(font, points)
            rename(font, family, 'Italic' if style == 'italic' else 'Regular', licence_name)
            opts = subset.Options()
            opts.layout_features = ['*']
            opts.name_IDs = ['*']
            opts.name_languages = ['*']
            opts.notdef_outline = True
            opts.hinting = False
            opts.flavor = 'woff2'
            sub = subset.Subsetter(opts)
            sub.populate(unicodes=UNICODES)
            sub.subset(font)
            out = f'{stem}{"-Italic" if style == "italic" else ""}.woff2'
            font.flavor = 'woff2'
            font.save(os.path.join(OUT, out))
            faces[style] = {
                'file': out, 'source': src, 'sizeAdjust': k,
                # @font-face overrides are scaled by size-adjust, so divide to land on SF's line box.
                'ascentOverride': round(SF_ASCENT / k, 5), 'descentOverride': round(SF_DESCENT / k, 5), 'lineGapOverride': SF_LINE_GAP,
                'fit': {'weights': face_fit['weights'], 'capHeightRatio': face_fit.get('capHeightRatio'),
                        'xHeightRatio': face_fit.get('xHeightRatio'), 'widths': face_fit.get('widths')},
            }
            print(f'{family:14} {style:6} {out:24} {os.path.getsize(os.path.join(OUT, out)) / 1024:6.0f} KB  from {src}  size-adjust {k}  wght default → {new_default:.1f}')
        shutil.copy(os.path.join(CACHE, f'{folder}-OFL.txt'), os.path.join(OUT, f'OFL-{licence_name.replace(" ", "")}.txt'))
        meta['families'][family] = {
            'design': design, 'source': licence_name, 'licence': f'OFL-{licence_name.replace(" ", "")}.txt', 'faces': faces,
            # Letter-spacing (points) per size the fallback adds to SF's tracking, from the upright regular fit.
            'trackingDelta': d['normal'].get('delta'),
        }
    with open(OUT_TS, 'w') as f:
        f.write('// AUTO-GENERATED by scripts/fonts/fallback.py from scripts/fonts/fallback-fit.json. Do not edit.\n')
        f.write(f'const fallbackFonts = {json.dumps(meta, indent=2)} as const;\nexport default fallbackFonts;\n')
    print('wrote', os.path.relpath(OUT_TS, ROOT))


if __name__ == '__main__':
    {'fetch': fetch, 'build': build}[sys.argv[1] if len(sys.argv) > 1 else 'build']()
