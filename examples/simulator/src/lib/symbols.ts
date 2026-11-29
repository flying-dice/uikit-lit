/**
 * The simulator's "system symbols": SF Symbol names → Lucide icons (ISC licence), registered through the kit's
 * UIImage.registerSymbolProvider(), the same way an app would supply its own icon set. SF Symbols themselves can't
 * be bundled (Apple's licence). Names the kit already ships stand-ins for are left to the kit.
 */
import { UIImage } from 'uikit-lit';

// Lazy loaders; only the mapped icons are fetched (loadSymbols), so the bundle doesn't carry all of Lucide.
const loaders = import.meta.glob('/node_modules/lucide-static/icons/*.svg', { query: '?raw', import: 'default' }) as Record<string, () => Promise<string>>;

/** SF Symbol name → Lucide icon name. */
const map: Record<string, string> = {
  // Settings
  airplane: 'plane',
  bluetooth: 'bluetooth',
  'antenna.radiowaves.left.and.right': 'radio-tower',
  'sun.max': 'sun',
  'sun.min': 'sun-dim',
  moon: 'moon',
  accessibility: 'person-standing',
  'hand.raised': 'hand',
  'hand.raised.fill': 'hand',
  textformat: 'type',
  'textformat.size': 'a-large-small',
  'textformat.size.smaller': 'a-arrow-down',
  'textformat.size.larger': 'a-arrow-up',
  bold: 'bold',
  'circle.lefthalf.filled': 'contrast',
  iphone: 'smartphone',
  ipad: 'tablet',
  'arrow.triangle.2.circlepath': 'refresh-cw',
  internaldrive: 'hard-drive',
  globe: 'globe',
  keyboard: 'keyboard',
  'character.book.closed': 'book-a',
  'photo.on.rectangle': 'images',
  'app.badge': 'app-window',
  'lock.fill': 'lock',
  lock: 'lock',
  'person.circle': 'circle-user',
  'speaker.wave.2': 'volume-2',
  'battery.75': 'battery-medium',
  'square.grid.3x3': 'grid-3x3',
  // Projects
  'square.stack.3d.up': 'layers',
  'square.stack.3d.up.fill': 'layers',
  checklist: 'list-checks',
  'doc.text': 'file-text',
  'doc.text.fill': 'file-text',
  'doc.richtext': 'file-type',
  'doc.badge.plus': 'file-plus',
  tray: 'inbox',
  'tray.full': 'inbox',
  flag: 'flag',
  'flag.fill': 'flag',
  tag: 'tag',
  'tag.fill': 'tag',
  'person.2': 'users',
  'person.2.fill': 'users',
  ladybug: 'bug',
  'ladybug.fill': 'bug',
  bookmark: 'bookmark',
  'bookmark.fill': 'bookmark',
  bolt: 'zap',
  'bolt.fill': 'zap',
  'line.3.horizontal.decrease': 'list-filter',
  'line.3.horizontal.decrease.circle': 'list-filter',
  'arrow.up.arrow.down': 'arrow-up-down',
  'rectangle.split.3x1': 'kanban',
  'list.bullet.rectangle': 'list',
  'archivebox': 'archive',
  'exclamationmark.triangle': 'triangle-alert',
  'exclamationmark.circle': 'circle-alert',
  'chevron.up.2': 'chevrons-up',
  'chevron.down.2': 'chevrons-down',
  'equal': 'equal',
  'text.bubble': 'message-square-text',
  'bubble.left': 'message-square',
  'calendar.badge.clock': 'calendar-clock',
  'square.and.pencil.circle': 'square-pen',
  'arrow.uturn.backward': 'undo-2',
  'arrow.uturn.forward': 'redo-2',
  'eye': 'eye',
  'circle.dashed': 'circle-dashed',
  'circle.inset.filled': 'circle-dot',
  'smallcircle.filled.circle': 'circle-dot',
  'arrow.right.circle': 'circle-arrow-right',
  'doc.on.clipboard': 'clipboard',
  link: 'link',
  'number': 'hash',
  'list.number': 'list-ordered',
  'text.alignleft': 'align-left',
  'paintpalette': 'palette',
  // Projects: project icons (DESIGN §8.4) and the M1 screens
  laptopcomputer: 'laptop',
  'server.rack': 'server',
  cpu: 'cpu',
  hammer: 'hammer',
  'wrench.and.screwdriver': 'wrench',
  paintbrush: 'paintbrush',
  'pencil.and.ruler': 'pencil-ruler',
  'building.2': 'building-2',
  cart: 'shopping-cart',
  briefcase: 'briefcase',
  'chart.bar': 'chart-column',
  megaphone: 'megaphone',
  book: 'book',
  graduationcap: 'graduation-cap',
  leaf: 'leaf',
  camera: 'camera',
  gamecontroller: 'gamepad-2',
  'checkmark.square': 'square-check',
  'checkmark.square.fill': 'square-check',
  'calendar.badge.exclamationmark': 'calendar-x',
  'play.fill': 'play',
  'tray.and.arrow.up': 'archive-restore',
  'arrow.counterclockwise': 'rotate-ccw',
  'xmark.circle': 'circle-x',
};


/**
 * The HIG's standard icons (developer.apple.com/design/human-interface-guidelines/icons → Standard icons), by their
 * official SF Symbol names, and the remaining symbols the Projects app uses. Renamed symbols resolve both ways in the
 * kit (doc.on.doc ⇄ document.on.document), so only the official name is listed.
 */
const standard: Record<string, string> = {
  scissors: 'scissors', 'document.on.document': 'copy', 'document.on.clipboard': 'clipboard-paste', checkmark: 'check',
  xmark: 'x', trash: 'trash-2', 'arrow.uturn.backward': 'undo-2', 'arrow.uturn.forward': 'redo-2', 'square.and.pencil': 'square-pen',
  'plus.square.on.square': 'copy-plus', pencil: 'pencil', folder: 'folder', paperclip: 'paperclip', plus: 'plus', ellipsis: 'ellipsis',
  'checkmark.circle': 'circle-check', 'textformat.superscript': 'superscript', 'textformat.subscript': 'subscript', bold: 'bold',
  italic: 'italic', underline: 'underline', 'text.alignleft': 'text-align-start', 'text.aligncenter': 'text-align-center',
  'text.justify': 'text-align-justify', 'text.alignright': 'text-align-end', magnifyingglass: 'search',
  'text.page.badge.magnifyingglass': 'file-search', 'line.3.horizontal.decrease': 'list-filter', 'square.and.arrow.up': 'share',
  printer: 'printer', 'person.crop.circle': 'circle-user-round', 'hand.thumbsdown': 'thumbs-down', 'hand.thumbsup': 'thumbs-up',
  'square.3.layers.3d.top.filled': 'layers-3', 'square.3.layers.3d.bottom.filled': 'layers-3',
  'square.2.layers.3d.top.filled': 'layers-2', 'square.2.layers.3d.bottom.filled': 'layers-2', alarm: 'alarm-clock',
  archivebox: 'archive', calendar: 'calendar',
  // Projects (Swift sources)
  'arrow.down.to.line': 'arrow-down-to-line', 'arrow.up.to.line': 'arrow-up-to-line', 'text.document': 'file-text',
  'doc.plaintext': 'file-text', 'line.3.horizontal.decrease.circle.fill': 'list-filter', 'list.bullet.indent': 'list-indent-increase',
  'square.on.circle': 'shapes',
};
// Names the kit draws keep its stand-ins (drawn to UIKit's measured geometry); the rest come from Lucide.
for (const [name, icon] of Object.entries(standard)) if (!UIImage.hasBuiltinSymbol(name)) map[name] ??= icon;

/** Glyphs Lucide doesn't draw (filled shapes, SF's priority marks), as 24 × 24 path data. */
const drawn: Record<string, string> = {
  'circle.fill': '<circle cx="12" cy="12" r="10" fill="currentColor"/>',
  exclamationmark: '<rect x="10.5" y="3" width="3" height="12" rx="1.5" fill="currentColor"/><circle cx="12" cy="19.5" r="1.8" fill="currentColor"/>',
  'exclamationmark.2': '<rect x="6.5" y="3" width="3" height="12" rx="1.5" fill="currentColor"/><circle cx="8" cy="19.5" r="1.8" fill="currentColor"/>'
    + '<rect x="14.5" y="3" width="3" height="12" rx="1.5" fill="currentColor"/><circle cx="16" cy="19.5" r="1.8" fill="currentColor"/>',
  'exclamationmark.3': '<rect x="3" y="3" width="3" height="12" rx="1.5" fill="currentColor"/><circle cx="4.5" cy="19.5" r="1.8" fill="currentColor"/>'
    + '<rect x="10.5" y="3" width="3" height="12" rx="1.5" fill="currentColor"/><circle cx="12" cy="19.5" r="1.8" fill="currentColor"/>'
    + '<rect x="18" y="3" width="3" height="12" rx="1.5" fill="currentColor"/><circle cx="19.5" cy="19.5" r="1.8" fill="currentColor"/>',
};

function glyph(svg: string) {
  // Keep the root's stroke attributes on a group; the kit sets width/height/viewBox on the outer <svg>.
  const attrs = /<svg([^>]*)>/.exec(svg)?.[1] ?? '';
  const keep = ['fill', 'stroke', 'stroke-width', 'stroke-linecap', 'stroke-linejoin']
    .map((a) => new RegExp(`\\s${a}="([^"]*)"`).exec(attrs)).filter(Boolean).map((m) => m![0]).join('');
  const inner = svg.replace(/<!--[\s\S]*?-->/g, '').replace(/^[\s\S]*?<svg[^>]*>/, '').replace(/<\/svg>\s*$/, '');
  const g = `<g${keep}>${inner}</g>`;
  return { width: 17, height: 17, viewBox: '0 0 24 24', svg: g, draw: () => g };
}

const glyphs = new Map<string, ReturnType<typeof glyph>>();

/**
 * Real SF Symbols for local development: export templates from the SF Symbols app (File → Export Template…, one file
 * per symbol named `<symbol name>.svg`) into examples/simulator/sf-symbols/, which git ignores. They replace the
 * stand-ins by name, with every weight and scale. SF Symbols' licence keeps them to software for Apple platforms, so
 * they load in the dev servers only and never reach a build (the glob is dropped when DEV is false).
 */
const templates: Record<string, () => Promise<string>> = import.meta.env.DEV
  ? import.meta.glob('../../sf-symbols/*.svg', { query: '?raw', import: 'default' }) as Record<string, () => Promise<string>>
  : {};

/** Fetch every mapped icon and register the provider. Call before the first render. */
export async function loadSymbols() {
  await Promise.all(Object.entries(templates).map(async ([path, load]) => {
    const name = path.split('/').pop()!.replace(/\.svg$/, '');
    try { UIImage.registerSymbolTemplate(name, await load()); } catch (e) { console.warn(`[symbols] ${name}: ${(e as Error).message}`); }
  }));
  const names = [...new Set(Object.values(map))];
  await Promise.all(names.map(async (n) => {
    const load = loaders[`/node_modules/lucide-static/icons/${n}.svg`];
    if (load) glyphs.set(n, glyph(await load()));
    else console.warn(`[symbols] no Lucide icon named ${n}`);
  }));
  for (const [name, svg] of Object.entries(drawn)) glyphs.set(`drawn:${name}`, { width: 17, height: 17, viewBox: '0 0 24 24', svg, draw: () => svg });
  UIImage.registerSymbolProvider((name) => glyphs.get(drawn[name] ? `drawn:${name}` : map[name] ?? map[name.replace(/\.fill$/, '')]));
}
