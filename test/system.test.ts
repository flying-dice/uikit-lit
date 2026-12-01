/** Behaviour tests: system pickers, print, UIDocument, accessibility audit (DOM-free logic and state machines). */
import assert from 'node:assert/strict';
import { UTType, acceptAttribute, UIImagePickerController, UIDocumentPickerViewController } from '../src/foundation/system-pickers.js';
import { UIPrintInteractionController, UIDocument } from '../src/foundation/print-and-document.js';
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
await test('UIDocument open, change, autosave and close', async () => {
  class Note extends UIDocument<string> {
    text = ''; saved: string[] = [];
    override contents() { return this.text; }
    override async load(b: Blob) { this.text = await b.text(); }
  }
  const store: Record<string, string> = { v: 'hello' };
  const doc = new Note('note.txt');
  doc.autosaveDelay = 5;
  doc.fileHandle = {
    getFile: async () => new File([store.v], 'note.txt'),
    createWritable: async () => ({ write: async (b: Blob) => { store.v = await b.text(); }, close: async () => {} }),
  };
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
