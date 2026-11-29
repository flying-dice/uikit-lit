/**
 * The open symbols the committed kit draws in place of Apple's SF Symbols (which stay local: see README → Apple assets).
 *
 * Framework7 Icons (MIT) were drawn after SF Symbols and mostly share their names (`square.and.arrow.up` →
 * `square_arrow_up`), so a name maps there automatically. This table covers the rest: SF Symbols renamed since
 * Framework7's set (`document.on.document` → `doc_on_doc`), and names Framework7 lacks, which come from Phosphor (MIT).
 * Each open glyph is fitted to the real symbol's measured frame and stroke weight, so layout matches UIKit exactly.
 */
export type OpenGlyph =
  | { set: 'f7'; icon: string; repeat?: number }
  | { set: 'phosphor'; icon: string; fill?: boolean };

const f7 = (icon: string, repeat?: number): OpenGlyph => ({ set: 'f7', icon, ...(repeat ? { repeat } : {}) });
const ph = (icon: string, fill = false): OpenGlyph => ({ set: 'phosphor', icon, ...(fill ? { fill } : {}) });

export const openSymbolMap: Record<string, OpenGlyph> = {
  // SF Symbols renames Framework7 predates
  document: f7('doc'), 'document.fill': f7('doc_fill'), 'document.badge.plus': ph('file-plus'),
  'document.on.document': f7('doc_on_doc'), 'document.on.document.fill': f7('doc_on_doc_fill'),
  'document.on.clipboard': f7('doc_on_clipboard'), 'document.on.clipboard.fill': f7('doc_on_clipboard_fill'),
  'text.document': f7('doc_text'), 'text.document.fill': f7('doc_text_fill'),
  'text.page': f7('doc_plaintext'), 'text.page.fill': f7('doc_text_fill'), 'text.page.badge.magnifyingglass': f7('doc_text_search'),
  'chevron.forward': f7('chevron_right'), 'chevron.backward': f7('chevron_left'),
  'arrow.uturn.backward': f7('arrow_uturn_left'), 'arrow.uturn.forward': f7('arrow_uturn_right'),
  'arrow.trianglehead.2.clockwise.rotate.90': f7('arrow_2_circlepath'),
  magnifyingglass: f7('search'),
  'square.and.arrow.up': f7('square_arrow_up'), 'square.and.arrow.up.fill': f7('square_arrow_up_fill'), 'square.and.pencil': f7('square_pencil'),
  gearshape: f7('gear_alt'), 'gearshape.fill': f7('gear_alt_fill'),
  'line.3.horizontal': f7('line_horizontal_3'), 'line.3.horizontal.decrease': f7('line_horizontal_3_decrease'),
  'line.3.horizontal.decrease.circle': f7('line_horizontal_3_decrease_circle'),
  'line.3.horizontal.decrease.circle.fill': f7('line_horizontal_3_decrease_circle_fill'),
  'sidebar.leading': f7('sidebar_left'), 'microphone.fill': f7('mic_fill'),
  'tray.and.arrow.up': f7('tray_arrow_up'), 'tray.and.arrow.up.fill': f7('tray_arrow_up_fill'),
  'wrench.and.screwdriver': f7('wrench'), 'wrench.and.screwdriver.fill': f7('wrench_fill'),
  'battery.100percent': f7('battery_100'), 'circle.lefthalf.filled': f7('circle_lefthalf_fill'),
  'textformat.size.larger': f7('textformat_size'), 'textformat.size.smaller': f7('textformat_size'), character: f7('textformat_alt'),
  iphone: f7('device_phone_portrait'), ipad: f7('device_tablet_portrait'), laptopcomputer: f7('device_laptop'),
  safari: f7('compass'), 'safari.fill': f7('compass_fill'), preview: f7('eye'),
  'square.2.layers.3d.top.filled': ph('stack-simple'), 'square.2.layers.3d.bottom.filled': ph('stack-simple'),
  'square.3.layers.3d.top.filled': f7('square_stack_3d_up'), 'square.3.layers.3d.bottom.filled': f7('square_stack_3d_up'),
  'apple.writing.tools': f7('pencil_outline'), 'calendar.badge.exclamationmark': f7('calendar'),
  // SF's priority marks: Framework7's exclamation mark, repeated
  'exclamationmark.2': f7('exclamationmark', 2), 'exclamationmark.3': f7('exclamationmark', 3),
  // From Phosphor
  accessibility: ph('person-arms-spread'), 'accessibility.fill': ph('person-arms-spread', true),
  bluetooth: ph('bluetooth'), cellularbars: f7('chart_bar_fill'),
  cpu: ph('cpu'), 'cpu.fill': ph('cpu', true),
  graduationcap: ph('graduation-cap'), 'graduationcap.fill': ph('graduation-cap', true),
  key: ph('key'), 'key.fill': ph('key', true),
  'ladybug.fill': ph('bug-beetle', true), leaf: ph('leaf'), 'leaf.fill': ph('leaf', true),
  megaphone: ph('megaphone'), 'megaphone.fill': ph('megaphone', true),
  'pencil.and.ruler': ph('pencil-ruler'), 'pencil.and.ruler.fill': ph('pencil-ruler', true),
  route: ph('path'), 'server.rack': ph('hard-drives'), target: ph('target'),
};

/** Stem thickness of each set's regular weight, in its own drawing units (the bar of its `minus`). */
export const openStem = { f7: 30.0977 - 25.9023, phosphor: 16 } as const;
