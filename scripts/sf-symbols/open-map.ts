/**
 * The open symbols the committed kit draws in place of Apple's SF Symbols (which stay local: see README → Apple assets).
 *
 * Framework7 Icons (MIT) were drawn after SF Symbols and mostly share their names (`square.and.arrow.up` →
 * `square_arrow_up`), so a name maps there automatically. This table covers the rest: SF Symbols renamed since
 * Framework7's set (`document.on.document` → `doc_on_doc`), and names Framework7 lacks, which come from Phosphor (MIT).
 * Each open glyph is fitted to the real symbol's measured frame and stroke weight, so layout matches UIKit exactly.
 */
export type OpenGlyph =
  | ({ set: 'f7'; icon: string; repeat?: number } & OpenFit)
  | ({ set: 'phosphor'; icon: string; fill?: boolean } & OpenFit)
  | ({ set: 'own'; icon: keyof typeof ownGlyphs } & OpenFit);
/** How the open drawing is matched to the real symbol beyond its frame and weight. */
interface OpenFit {
  /** The drawing's stroke thickness in its own units, or 'measured' to measure it (default: the set's regular stem). */
  stem?: number | 'measured';
  /** The real symbol's strokes as a fraction of the stem of its weight (default 1; measured from UIKit's ink). */
  weight?: number;
  /** The real symbol's ink as a fraction of its alignment rect (default 1; measured from UIKit's ink). */
  fit?: number;
  /** The real ink's centre as a fraction of its alignment rect from the rect's centre ([x, y], +y down; needs `fit` < 1 to leave room). */
  shift?: [number, number];
  /** Stretch the drawing's height to the aspect of the real alignment rect (default false). */
  stretch?: boolean;
  /** The real symbol also draws its body filled at this opacity of the tint (a hierarchical layer: iphone, ipad). */
  bodyFill?: number;
}

/** A capsule (a stroke with round ends) as an outline: from (x1, y1) to (x2, y2), `w` thick. */
function capsule(x1: number, y1: number, x2: number, y2: number, w: number): string {
  const r = w / 2, len = Math.hypot(x2 - x1, y2 - y1), nx = ((y2 - y1) / len) * r, ny = (-(x2 - x1) / len) * r, f = (n: number) => Math.round(n * 100) / 100;
  return `M${f(x1 + nx)} ${f(y1 + ny)}L${f(x2 + nx)} ${f(y2 + ny)}A${r} ${r} 0 0 1 ${f(x2 - nx)} ${f(y2 - ny)}L${f(x1 - nx)} ${f(y1 - ny)}A${r} ${r} 0 0 1 ${f(x1 + nx)} ${f(y1 + ny)}Z`;
}
const circle = (cx: number, cy: number, r: number) => `M${cx - r} ${cy}A${r} ${r} 0 1 0 ${cx + r} ${cy}A${r} ${r} 0 1 0 ${cx - r} ${cy}Z`;

/**
 * Drawings of our own, for symbols neither Framework7 nor Phosphor has a close match for (filled, drawn as outlines in the units they were
 * measured in: shapes clockwise, holes counter-clockwise). Each is shaped after UIKit's ink as it renders in the parity evidence, not
 * after Apple's outlines.
 */
export const ownGlyphs = {
  // ladybug.fill: domed head with two antennae, round body split by a slit and dotted with six spots, six legs
  ladybug: [
    'M187 220C187 176 215 148 255 148C295 148 323 176 323 220Z',
    capsule(203, 133, 226, 152, 15), capsule(307, 133, 284, 152, 15),
    'M145 330C145 275 170 232 225 227L285 227C340 232 365 275 365 330C365 380 325 419 255 419C185 419 145 380 145 330Z',
    'M249 262V412H262V262Z', circle(205, 268, 16), circle(305, 268, 16), circle(190, 318, 20), circle(320, 318, 20), circle(208, 368, 16), circle(302, 368, 16),
    capsule(138, 217, 162, 236, 16), capsule(372, 217, 348, 236, 16), capsule(114, 298, 154, 298, 17), capsule(396, 298, 356, 298, 17),
    capsule(138, 398, 162, 378, 16), capsule(372, 398, 348, 378, 16),
  ].join(''),
} as const;

const f7 = (icon: string, repeat?: number): OpenGlyph => ({ set: 'f7', icon, ...(repeat ? { repeat } : {}) });
const ph = (icon: string, fill = false): OpenGlyph => ({ set: 'phosphor', icon, ...(fill ? { fill } : {}) });

export const openSymbolMap: Record<string, OpenGlyph> = {
  // SF Symbols renames Framework7 predates
  document: f7('doc'), 'document.fill': f7('doc_fill'), 'document.badge.plus': ph('file-plus'),
  'document.on.document': f7('doc_on_doc'), 'document.on.document.fill': f7('doc_on_doc_fill'),
  'document.on.clipboard': f7('doc_on_clipboard'), 'document.on.clipboard.fill': f7('doc_on_clipboard_fill'),
  'text.document': f7('doc_text'), 'text.document.fill': f7('doc_text_fill'),
  'richtext.page': f7('doc_richtext'), terminal: ph('terminal-window'), 'apple.terminal': ph('terminal-window'), 'chevron.left.forwardslash.chevron.right': f7('chevron_left_slash_chevron_right'),
  'text.page': f7('doc_plaintext'), 'text.page.fill': f7('doc_text_fill'), 'text.page.badge.magnifyingglass': f7('doc_text_search'),
  'chevron.forward': f7('chevron_right'), 'chevron.backward': f7('chevron_left'),
  'arrow.uturn.backward': f7('arrow_uturn_left'), 'arrow.uturn.forward': f7('arrow_uturn_right'),
  'arrow.trianglehead.2.clockwise.rotate.90': f7('arrow_2_circlepath'),
  magnifyingglass: f7('search'),
  'square.and.arrow.up': f7('square_arrow_up'), 'square.and.arrow.up.fill': f7('square_arrow_up_fill'), 'square.and.pencil': f7('square_pencil'),
  gearshape: f7('gear_alt'), 'gearshape.fill': f7('gear_alt_fill'),
  // Bars as thick as the weight's stem (the drawing's own are thinner than its minus); the kit's fit leaves an eroded drawing about 1.5% short of its rect (22 pt light: ink 65 px against UIKit's 66)
  'line.3.horizontal': { set: 'f7', icon: 'line_horizontal_3', stem: 'measured', fit: 1.015 }, 'line.3.horizontal.decrease': f7('line_horizontal_3_decrease'),
  'line.3.horizontal.decrease.circle': f7('line_horizontal_3_decrease_circle'),
  'line.3.horizontal.decrease.circle.fill': f7('line_horizontal_3_decrease_circle_fill'),
  'sidebar.leading': f7('sidebar_left'), 'microphone.fill': f7('mic_fill'),
  'tray.and.arrow.up': f7('tray_arrow_up'), 'tray.and.arrow.up.fill': f7('tray_arrow_up_fill'),
  'wrench.and.screwdriver': f7('wrench'), 'wrench.and.screwdriver.fill': f7('wrench_fill'),
  'battery.100percent': f7('battery_100'), 'circle.lefthalf.filled': f7('circle_lefthalf_fill'),
  'textformat.size.larger': f7('textformat_size'), 'textformat.size.smaller': f7('textformat_size'), character: f7('textformat_alt'),
  // Hierarchical: UIKit's iphone and ipad fill the body at 25% of the tint (interior 191,222,255 on white for 0,122,255)
  iphone: { set: 'f7', icon: 'device_phone_portrait', bodyFill: 0.25 }, ipad: { set: 'f7', icon: 'device_tablet_portrait', bodyFill: 0.25 }, laptopcomputer: f7('device_laptop'),
  safari: f7('compass'), 'safari.fill': f7('compass_fill'), preview: f7('eye'),
  'square.2.layers.3d.top.filled': ph('stack-simple'), 'square.2.layers.3d.bottom.filled': ph('stack-simple'),
  'square.3.layers.3d.top.filled': f7('square_stack_3d_up'), 'square.3.layers.3d.bottom.filled': f7('square_stack_3d_up'),
  'apple.writing.tools': f7('pencil_outline'), 'calendar.badge.exclamationmark': f7('calendar'),
  // Measured from UIKit's ink (swipe action, 18 pt regular): strokes 3.5 px against 4.7 px for the weight's stem, ink 51 x 47 px in a 53 x 49 px rect
  // Measured from UIKit's ink (multiselect, 22 pt regular): ring 4.6 px against 5.8 px for the weight's stem, ink 64 x 65 px in a 66 px rect (fit 0.985 after the kit's own shrink), centred 1.5 px above the rect's centre
  circle: { set: 'f7', icon: 'circle', weight: 0.83, fit: 0.985, shift: [0, -0.023] },
  archivebox: { set: 'f7', icon: 'archivebox', weight: 0.74, fit: 0.962 },
  // Measured from UIKit's ink (043 issue icon): 33 x 54 px, taller than Framework7's 33 x 45
  'bookmark.fill': { set: 'f7', icon: 'bookmark_fill', stretch: true }, bookmark: { set: 'f7', icon: 'bookmark', stretch: true },
  // SF's priority marks: Framework7's exclamation mark, repeated
  'exclamationmark.2': f7('exclamationmark', 2), 'exclamationmark.3': f7('exclamationmark', 3),
  // From Phosphor
  accessibility: ph('person-arms-spread'), 'accessibility.fill': ph('person-arms-spread', true),
  bluetooth: ph('bluetooth'), cellularbars: f7('chart_bar_fill'),
  cpu: ph('cpu'), 'cpu.fill': ph('cpu', true),
  graduationcap: ph('graduation-cap'), 'graduationcap.fill': ph('graduation-cap', true),
  key: ph('key'), 'key.fill': ph('key', true),
  'ladybug.fill': { set: 'own', icon: 'ladybug' }, leaf: ph('leaf'), 'leaf.fill': ph('leaf', true),
  megaphone: ph('megaphone'), 'megaphone.fill': ph('megaphone', true),
  'pencil.and.ruler': ph('pencil-ruler'), 'pencil.and.ruler.fill': ph('pencil-ruler', true),
  route: ph('path'), 'server.rack': ph('hard-drives'), target: ph('target'),
};

/** Stem thickness of each set's regular weight, in its own drawing units (the bar of its `minus`). */
export const openStem = { f7: 30.0977 - 25.9023, phosphor: 16, own: 16 } as const;
