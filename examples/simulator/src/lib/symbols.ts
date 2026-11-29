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

/** Fetch every mapped icon and register the provider. Call before the first render. */
export async function loadSymbols() {
  const names = [...new Set(Object.values(map))];
  await Promise.all(names.map(async (n) => {
    const load = loaders[`/node_modules/lucide-static/icons/${n}.svg`];
    if (load) glyphs.set(n, glyph(await load()));
    else console.warn(`[symbols] no Lucide icon named ${n}`);
  }));
  UIImage.registerSymbolProvider((name) => glyphs.get(map[name] ?? map[name.replace(/\.fill$/, '')]));
}
