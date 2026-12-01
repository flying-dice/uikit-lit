/** Behaviour tests: system pickers, print, UIDocument, accessibility audit (DOM-free logic and state machines). */
import assert from 'node:assert/strict';
import { UTType, acceptAttribute, UIImagePickerController, UIDocumentPickerViewController } from '../src/foundation/system-pickers.js';
import { UIPrintInteractionController, UIDocument, UIDocumentConflictError } from '../src/foundation/print-and-document.js';
import { contrastRatio, performAccessibilityAudit, accessibleName } from '../src/foundation/accessibility-audit.js';

let n = 0;
const test = async (name: string, fn: () => void | Promise<void>) => { await fn(); n++; console.log(`ok  ${name}`); };
const file = (name: string, type: string) => new File(['x'], name, { type });

await test('UTType maps to an accept attribute', () => {
  assert.equal(acceptAttribute([UTType.pdf, UTType.png]), 'application/pdf,image/png');
  assert.equal(acceptAttribute([UTType.folder]), '');
  assert.equal(acceptAttribute([UTType.data, UTType.pdf]), '');
  assert.equal(UTType.fromFilenameExtension('.JPG'), UTType.jpeg);
});
await test('UIImagePickerController reports a picked image and a cancel', async () => {
  const p = new UIImagePickerController();
  const events: string[] = [];
  p.delegate = {
    imagePickerControllerDidFinishPickingMediaWithInfo: (_p, info) => events.push(`pick:${info.mediaType}:${info.file.name}`),
    imagePickerControllerDidCancel: () => events.push('cancel'),
  };
  p.chooser = async (o) => { events.push(`accept:${o.accept}:${o.capture ?? '-'}`); return [file('a.png', 'image/png')]; };
  await p.present();
  p.chooser = async () => [];
  await p.present();
  p.sourceType = 'camera'; p.cameraDevice = 'front'; p.mediaTypes = ['public.image', 'public.movie'];
  p.chooser = async (o) => { events.push(`accept:${o.accept}:${o.capture}`); return []; };
  await p.present();
  assert.deepEqual(events, ['accept:image/*:-', 'pick:public.image:a.png', 'cancel', 'accept:image/*,video/*:user', 'cancel']);
});
await test('UIDocumentPickerViewController honours multiple selection and cancel', async () => {
  const d = new UIDocumentPickerViewController({ forOpeningContentTypes: [UTType.pdf] });
  d.allowsMultipleSelection = true;
  let got: File[] = [], cancelled = 0, multiple = false;
  d.delegate = { documentPickerDidPickDocumentsAt: (_p, f) => { got = f; }, documentPickerWasCancelled: () => { cancelled++; } };
  d.chooser = async (o) => { multiple = o.multiple; assert.equal(o.accept, 'application/pdf'); return [file('a.pdf', 'application/pdf'), file('b.pdf', 'application/pdf')]; };
  await d.present();
  assert.equal(got.length, 2); assert.ok(multiple);
  d.chooser = async () => []; await d.present();
  assert.equal(cancelled, 1);
});
await test('UIPrintInteractionController prints items and reports completion', async () => {
  const c = new UIPrintInteractionController();
  let printed = 0;
  c.printer = () => { printed++; };
  const results: Array<[boolean, string | null]> = [];
  await c.present(true, (_c, ok, err) => results.push([ok, err?.message ?? null]));
  c.printingItem = 'x'; // no document in Node: strings are passed through without a frame
  await c.present(true, (_c, ok, err) => results.push([ok, err?.message ?? null]));
  assert.deepEqual(results, [[false, 'No printing item'], [true, null]]);
  assert.equal(printed, 1);
});
/** A file handle fake with a stable modification time that advances on every write (as a real file's does). */
const fakeHandle = (store: Record<string, string>, o: { failWrite?: boolean } = {}) => {
  const h = {
    mtime: 1_000_000, o,
    getFile: async () => new File([store.v], 'note.txt', { lastModified: h.mtime }),
    createWritable: async () => {
      if (h.o.failWrite) throw new Error('denied');
      return { write: async (b: Blob) => { store.v = await b.text(); h.mtime += 1000; }, close: async () => {} };
    },
    /** Another app or window saves the file. */
    external(text: string) { store.v = text; h.mtime += 5000; },
  };
  return h;
};
class Note extends UIDocument<string> {
  text = ''; errors: Error[] = []; conflicts = 0;
  override contents() { return this.text; }
  override async load(b: Blob) { this.text = await b.text(); }
  override handleError(e: Error) { this.errors.push(e); }
}
await test('UIDocument open, change, autosave and close', async () => {
  class Note extends UIDocument<string> {
    text = ''; saved: string[] = [];
    override contents() { return this.text; }
    override async load(b: Blob) { this.text = await b.text(); }
  }
  const store: Record<string, string> = { v: 'hello' };
  const doc = new Note('note.txt');
  doc.autosaveDelay = 5;
  const fh = fakeHandle(store);
  doc.fileHandle = fh;
  assert.deepEqual(doc.documentState, ['closed']);
  assert.ok(await doc.open());
  assert.equal(doc.text, 'hello'); assert.deepEqual(doc.documentState, ['normal']);
  doc.text = 'edited'; doc.updateChangeCount('change');
  assert.ok(doc.hasUnsavedChanges);
  await new Promise((r) => setTimeout(r, 30));
  assert.equal(store.v, 'edited'); assert.ok(!doc.hasUnsavedChanges);
  doc.text = 'last'; doc.updateChangeCount('change');
  assert.ok(await doc.close());
  assert.equal(store.v, 'last'); assert.deepEqual(doc.documentState, ['closed']);
  doc.fileHandle = { getFile: async () => { throw new Error('gone'); }, createWritable: async () => { throw new Error('denied'); } };
  assert.ok(!(await doc.open()));
  await doc.open().catch(() => {});
  doc.documentState = ['normal']; doc.updateChangeCount('cleared'); doc.text = 'x'; doc.hasUnsavedChanges = true;
  assert.ok(!(await doc.save()));
  assert.ok(doc.documentState.includes('savingError'));
});
await test('UIDocument detects a file changed on disk and reports inConflict (File System Access lastModified)', async () => {
  const store = { v: 'one' }; const fh = fakeHandle(store);
  const doc = new Note('a.txt'); doc.fileHandle = fh; let conflict: UIDocumentConflictError | null = null;
  doc.onConflict = (_d, e) => { conflict = e; };
  await doc.open(); assert.equal(await doc.detectConflict(), false);
  doc.text = 'mine'; doc.updateChangeCount('change');
  fh.external('theirs');
  assert.equal(await doc.save(), false);   // refused: the file is newer than what was opened
  assert.ok(doc.documentState.includes('inConflict')); assert.equal(store.v, 'theirs');
  assert.ok(conflict && (conflict as UIDocumentConflictError).diskModificationDate > (conflict as UIDocumentConflictError).knownModificationDate);
  assert.ok(doc.errors[0] instanceof UIDocumentConflictError); assert.ok(doc.hasUnsavedChanges);
  assert.equal(await doc.autosave(), false);   // autosave holds off while the conflict is open
});
await test('UIDocument.resolveConflict: keepMine overwrites, useDisk reloads, no argument only clears', async () => {
  const mk = async () => { const store = { v: 'one' }; const fh = fakeHandle(store); const doc = new Note('a.txt'); doc.fileHandle = fh; await doc.open(); doc.text = 'mine'; doc.updateChangeCount('change'); fh.external('theirs'); await doc.save(); return { store, fh, doc }; };
  let c = await mk();
  assert.equal(await c.doc.resolveConflict('keepMine'), true);
  assert.equal(c.store.v, 'mine'); assert.deepEqual(c.doc.documentState, ['normal']); assert.ok(!c.doc.hasUnsavedChanges);
  assert.equal(await c.doc.detectConflict(), false);   // the date was refreshed from the file after the write
  c = await mk();
  assert.equal(await c.doc.resolveConflict('useDisk'), true);
  assert.equal(c.doc.text, 'theirs'); assert.ok(!c.doc.hasUnsavedChanges); assert.deepEqual(c.doc.documentState, ['normal']);
  c = await mk();
  await c.doc.resolveConflict(); assert.ok(!c.doc.documentState.includes('inConflict')); assert.equal(c.store.v, 'theirs');
  assert.equal(await c.doc.detectConflict(), true);   // still newer on disk: a later save conflicts again
});
await test('UIDocument saving error: a failed write sets savingError, keeps changes, and a retry clears it', async () => {
  const store = { v: 'one' }; const fh = fakeHandle(store, { failWrite: true });
  const doc = new Note('a.txt'); doc.fileHandle = fh; await doc.open();
  doc.text = 'x'; doc.updateChangeCount('change');
  assert.equal(await doc.save(), false);
  assert.ok(doc.documentState.includes('savingError')); assert.equal(doc.errors[0].message, 'denied'); assert.ok(doc.hasUnsavedChanges); assert.equal(store.v, 'one');
  fh.o.failWrite = false;
  assert.equal(await doc.save(), true); assert.deepEqual(doc.documentState, ['normal']); assert.equal(store.v, 'x');
});
await test('UIDocument autosave: one timer per burst of changes, honours autosaveDelay, done cancels it', async () => {
  const store = { v: 'one' }; const fh = fakeHandle(store);
  const doc = new Note('a.txt'); doc.fileHandle = fh; doc.autosaveDelay = 20; await doc.open();
  doc.text = 'a'; doc.updateChangeCount('change'); doc.text = 'b'; doc.updateChangeCount('change');
  await new Promise((r) => setTimeout(r, 5)); assert.equal(store.v, 'one');   // not before the delay
  await new Promise((r) => setTimeout(r, 40)); assert.equal(store.v, 'b'); assert.ok(!doc.hasUnsavedChanges);
  doc.text = 'c'; doc.updateChangeCount('change'); doc.updateChangeCount('done');
  await new Promise((r) => setTimeout(r, 40)); assert.equal(store.v, 'b');   // cancelled
  assert.equal(await doc.autosave(), true);   // nothing to save
  const closed = new Note('b.txt'); closed.autosaveDelay = 5; closed.updateChangeCount('change');   // not open: no timer
  await new Promise((r) => setTimeout(r, 20)); assert.ok(closed.hasUnsavedChanges);
});
await test('contrast ratio matches WCAG', () => {
  assert.ok(Math.abs(contrastRatio([0, 0, 0], [255, 255, 255]) - 21) < 0.01);
  assert.ok(contrastRatio([119, 119, 119], [255, 255, 255]) > 4.4 && contrastRatio([119, 119, 119], [255, 255, 255]) < 4.6);
});
await test('accessibility audit flags unlabeled controls (fake tree)', () => {
  (globalThis as any).Element = class {}; (globalThis as any).HTMLInputElement = class {}; (globalThis as any).HTMLElement = class {};
  const mk = (tag: string, attrs: Record<string, string>, text = '', w = 50, h = 50, children: any[] = []) => {
    const el: any = Object.assign(new (globalThis as any).Element(), {
      tagName: tag, children, textContent: text, shadowRoot: null, parentElement: null,
      getAttribute: (k: string) => attrs[k] ?? null, hasAttribute: (k: string) => k in attrs,
      closest: () => null, getBoundingClientRect: () => ({ width: w, height: h }), getRootNode: () => ({}),
    });
    children.forEach((c) => { c.parentElement = el; });
    return el;
  };
  const good = mk('BUTTON', { 'aria-label': 'Close' });
  const unlabeled = mk('BUTTON', {});
  const small = mk('BUTTON', { 'aria-label': 'Tiny' }, '', 20, 20);
  const root = mk('DIV', {}, '', 300, 300, [good, unlabeled, small]);
  const issues = performAccessibilityAudit(root, { auditTypes: ['elementDescription', 'hitRegion'] });
  assert.deepEqual(issues.map((i) => [i.auditType, i.element]), [['elementDescription', unlabeled], ['hitRegion', small]]);
  assert.equal(accessibleName(good), 'Close');
  assert.equal(performAccessibilityAudit(root, { auditTypes: ['hitRegion'], ignore: (i) => i.element === small }).length, 0);
});

await test('accessibility audit: hitRegion (44 pt), trait, parentChild and interactive-ness on a fake tree', () => {
  (globalThis as any).Element = class {}; (globalThis as any).HTMLInputElement = class {}; (globalThis as any).HTMLElement = class {};
  const matches = (el: any, sel: string) => sel.split(',').some((q) => { const m = q.match(/\[(\w[\w-]*)="([^"]*)"\]/); return !!m && el.attrs[m[1]] === m[2]; });
  const mk = (tag: string, attrs: Record<string, string>, w = 50, h = 50, children: any[] = []) => {
    const el: any = Object.assign(new (globalThis as any).Element(), {
      tagName: tag, attrs, children, textContent: 'x', shadowRoot: null, parentElement: null,
      getAttribute: (k: string) => attrs[k] ?? null, hasAttribute: (k: string) => k in attrs,
      closest(sel: string) { for (let e = el; e; e = e.parentElement) if (matches(e, sel)) return e; return null; },
      getBoundingClientRect: () => ({ width: w, height: h }), getRootNode: () => ({}),
    });
    children.forEach((c) => { c.parentElement = el; });
    return el;
  };
  const audit = (root: any, auditTypes: any, extra: object = {}) => performAccessibilityAudit(root, { auditTypes, ...extra });
  // hitRegion: exactly 44 passes, 43.67 (pixel-grid layout of 44) passes within the 0.5 pt tolerance, 43.4 in either axis fails, non-interactive and zero-sized elements are skipped, minimumHitRegion is honoured
  const ok44 = mk('BUTTON', {}, 44, 44), tooNarrow = mk('BUTTON', {}, 43.4, 60), fractional = mk('BUTTON', {}, 43.67, 44), tooShort = mk('A', {}, 60, 30), label = mk('SPAN', {}, 10, 10), zero = mk('BUTTON', {}, 0, 0);
  const sw = mk('UI-SWITCH', {}, 51, 31), slider = mk('DIV', { role: 'slider' }, 200, 20);
  const root = mk('DIV', {}, 400, 400, [ok44, tooNarrow, fractional, tooShort, label, zero, sw, slider]);
  assert.deepEqual(audit(root, ['hitRegion']).map((i) => i.element), [tooNarrow, tooShort, sw, slider]);
  assert.match(audit(root, ['hitRegion'])[0].detailedDescription, /44 x 44 pt/);
  assert.deepEqual(audit(root, ['hitRegion'], { minimumHitRegion: 20 }).map((i) => i.element), []);
  assert.deepEqual(audit(root, ['hitRegion'], { hitRegionTolerance: 0 }).map((i) => i.element), [tooNarrow, fractional, tooShort, sw, slider]);
  assert.equal(audit(root, ['hitRegion']).every((i) => i.auditType === 'hitRegion' && i.compactDescription === 'Hit area is too small'), true);
  // bar button items inside a navigation bar or toolbar: the bar's 44 pt height is their hit region, so only height is checked
  const narrowItem = mk('UI-BAR-BUTTON-ITEM', { role: 'button' }, 39, 44), shortItem = mk('UI-BAR-BUTTON-ITEM', { role: 'button' }, 60, 30), looseItem = mk('UI-BAR-BUTTON-ITEM', { role: 'button' }, 39, 44);
  const bar = mk('UI-NAVIGATION-BAR', {}, 400, 44, [narrowItem, shortItem]);
  const stray = mk('DIV', {}, 400, 100, [looseItem]);
  const slotted = mk('UI-BAR-BUTTON-ITEM', { role: 'button', slot: 'trailing-items' }, 42, 44), slottedShort = mk('UI-BAR-BUTTON-ITEM', { role: 'button', slot: 'toolbar-items' }, 42, 40);
  const vc = mk('DIV', {}, 400, 400, [slotted, slottedShort]);
  assert.deepEqual(audit(vc, ['hitRegion']).map((i) => i.element), [slottedShort]);   // slotted into a bar: height only
  assert.deepEqual(audit(bar, ['hitRegion']).map((i) => i.element), [shortItem]);
  assert.deepEqual(audit(stray, ['hitRegion']).map((i) => i.element), [looseItem]);   // outside a bar the item is held to 44 x 44
  assert.deepEqual(audit(bar, ['hitRegion'], { systemBarItemsUseBarHitRegion: false }).map((i) => i.element), [narrowItem, shortItem]);
  // a text input inside a cell is measured by the cell
  const cellInput = mk('INPUT', {}, 306, 28), looseInput = mk('INPUT', {}, 306, 28);
  const listCell: any = mk('DIV', {}, 400, 44, [cellInput]); listCell.contentView = {};
  const inputs = mk('DIV', {}, 400, 400, [listCell, looseInput]);
  assert.deepEqual(audit(inputs, ['hitRegion']).map((i) => i.element), [looseInput]);
  // trait: a button's aria-disabled must be true or false
  const emptyDisabled = mk('DIV', { role: 'button', 'aria-disabled': '' });   // an empty aria-disabled is false in ARIA: not a defect
  const badTrait = mk('DIV', { role: 'button', 'aria-disabled': 'maybe' }), goodTrait = mk('DIV', { role: 'button', 'aria-disabled': 'true' }), notButton = mk('DIV', { role: 'link', 'aria-disabled': 'maybe' });
  const t = mk('DIV', {}, 300, 300, [badTrait, goodTrait, notButton, emptyDisabled]);
  assert.deepEqual(audit(t, ['trait']).map((i) => [i.auditType, i.element]), [['trait', badTrait]]);
  // parentChild: a focusable interactive element inside a role=button / link
  const inner = mk('BUTTON', { tabindex: '0' }), plain = mk('BUTTON', {}), outer = mk('DIV', { role: 'button' }, 100, 100, [inner]), outerLink = mk('DIV', { role: 'link' }, 100, 100, [mk('BUTTON', { tabindex: '0' })]);
  const free = mk('BUTTON', { tabindex: '0' });
  const pc = mk('DIV', {}, 300, 300, [outer, outerLink, plain, free]);
  assert.deepEqual(audit(pc, ['parentChild']).map((i) => i.element), [inner, outerLink.children[0]]);
  assert.deepEqual(audit(pc, ['parentChild'], { ignore: (i: any) => i.element === inner }).map((i) => i.element), [outerLink.children[0]]);
  // names: accessibilityLabel property, placeholder, nested shadow text; collapsed (0 x 0) elements are skipped
  const named = mk('BUTTON', {}, 50, 50); named.textContent = ''; named.accessibilityLabel = 'Label';
  const field = mk('INPUT', { placeholder: 'Search' }, 306, 44); field.textContent = '';
  const nested = mk('BUTTON', {}, 50, 50); nested.textContent = ''; nested.shadowRoot = { children: [Object.assign(mk('DIV', {}, 10, 10), { textContent: '' })] };
  nested.shadowRoot.children[0].shadowRoot = { children: [Object.assign(mk('SPAN', {}, 10, 10), { textContent: 'Deep title' })] };
  const empty = mk('BUTTON', {}, 50, 50); empty.textContent = '';
  const collapsedHeading = mk('DIV', { role: 'heading' }, 0, 0); collapsedHeading.textContent = '';
  const emptyHeading = mk('DIV', { role: 'heading' }, 402, 39); emptyHeading.textContent = '';
  const withValue = mk('TEXTAREA', {}, 300, 100); withValue.textContent = ''; withValue.value = 'Page body';
  const noValue = mk('TEXTAREA', {}, 300, 100); noValue.textContent = ''; noValue.value = '  ';
  const names = mk('DIV', {}, 400, 400, [named, field, nested, empty, collapsedHeading, emptyHeading, withValue, noValue]);
  assert.deepEqual(audit(names, ['elementDescription']).map((i) => i.element), [empty, emptyHeading, noValue]);
  assert.equal(accessibleName(nested), 'Deep title'); assert.equal(accessibleName(field), 'Search'); assert.equal(accessibleName(named), 'Label');
  // only the requested types run
  assert.deepEqual(audit(pc, ['trait']), []);
});

await test('colour and font picker controllers (delegate callbacks, colour maths)', async () => {
  const g = globalThis as any;
  g.customElements ??= { get: () => undefined, define: () => {} };
  g.HTMLElement ??= class {};
  const v = await import('../src/components/organisms/system-picker-views.js');
  const rgb = v.hsbToRGB({ h: 0, s: 1, b: 1, a: 1 });
  assert.deepEqual([rgb.r, rgb.g, rgb.b], [1, 0, 0]);
  const back = v.rgbToHSB(v.parseColor('#00FF80')!);
  assert.ok(Math.abs(back.h - 0.4167) < 0.001 && back.s === 1 && back.b === 1);
  assert.equal(v.hexString(v.parseColor('rgba(255, 149, 0, 0.5)')!), '#FF950080');
  const calls: string[] = [];
  const c = new v.UIColorPickerViewController();
  c.supportsAlpha = false;
  c.delegate = { colorPickerViewControllerDidSelectColor: (_p, color, cont) => calls.push(`${color}:${cont}`), colorPickerViewControllerDidFinish: () => calls.push('done') };
  c.select({ r: 1, g: 0, b: 0, a: 0.4 }, true);
  c.finish();
  assert.deepEqual(calls, ['rgb(255, 0, 0):true', 'done']);
  assert.equal(v.colorGrid().length, 10);
  const f = new v.UIFontPickerViewController({ filteredTraits: ['traitMonoSpace'] });
  const picked: string[] = [];
  f.delegate = { fontPickerViewControllerDidPickFont: (_p, font) => picked.push(font.family) };
  assert.deepEqual(f.visibleFamilies(), ['Courier New', 'Menlo']);
  assert.deepEqual(f.visibleFamilies('men'), ['Menlo']);
  f.pick('Menlo');
  assert.deepEqual(picked, ['Menlo']);
});

console.log(`${n} system tests passed`);
