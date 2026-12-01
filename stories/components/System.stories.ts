import type { Meta, StoryObj } from '@storybook/web-components-vite';
import { html, render } from 'lit';
import {
  UIImagePickerController, UIDocumentPickerViewController, UIColorPickerViewController, UIFontPickerViewController,
  UIPrintInteractionController, UIDocument, UTType, performAccessibilityAudit,
} from 'uikit-lit';

/** System UI (pickers, printing, documents, audit). The OS interfaces are native choosers on the web. */
const meta: Meta = { title: 'Components/System', parameters: { deviceFrame: false } };
export default meta;

const doc = (title: string, code: string) => ({ docs: { description: { story: `${title}\n\n\`\`\`ts\n${code}\n\`\`\`` } } });
const log = (el: HTMLElement | null, text: string) => { if (el) el.textContent = text; };

export const ImagePicker: StoryObj = {
  parameters: doc('UIImagePickerController: an `<input type=file accept=image/*>`; call `present()` from a click.', `const picker = new UIImagePickerController();
picker.sourceType = 'photoLibrary';
picker.delegate = {
  imagePickerControllerDidFinishPickingMediaWithInfo: (p, info) => { img.src = info.originalImage!; },
  imagePickerControllerDidCancel: () => {},
};
await picker.present();`),
  render: () => {
    const img = document.createElement('img'); img.style.cssText = 'max-width:200px;display:block;margin-top:8px';
    const picker = new UIImagePickerController();
    picker.delegate = { imagePickerControllerDidFinishPickingMediaWithInfo: (_p, info) => { img.src = info.originalImage!; } };
    return html`<ui-button configuration="filled" title="Choose Photo" @click=${() => picker.present()}></ui-button>${img}`;
  },
};

export const DocumentPicker: StoryObj = {
  parameters: doc('UIDocumentPickerViewController: a kit-drawn document browser (Recents / Shared / Browse tabs, search, empty state) presented as a page sheet, fitted to UIKit (card 090). The Browse tab opens the real `<input type=file>` (UTTypes become its `accept`); Cancel calls `documentPickerWasCancelled`.', `const picker = new UIDocumentPickerViewController({ forOpeningContentTypes: [UTType.pdf, UTType.plainText] });
picker.allowsMultipleSelection = true;
picker.delegate = { documentPickerDidPickDocumentsAt: (p, files) => import(files) };
await picker.present();`),
  render: () => {
    const out = document.createElement('p');
    const picker = new UIDocumentPickerViewController({ forOpeningContentTypes: [UTType.pdf, UTType.plainText] });
    picker.allowsMultipleSelection = true;
    picker.delegate = {
      documentPickerDidPickDocumentsAt: (_p, f) => log(out, f.map((x) => x.name).join(', ')),
      documentPickerWasCancelled: () => log(out, 'Cancelled'),
    };
    return html`<ui-button configuration="filled" title="Choose Documents" @click=${() => picker.present()}></ui-button>${out}`;
  },
};

export const ColorPicker: StoryObj = {
  parameters: doc('UIColorPickerViewController: a swatch grid, channel sliders and a hex field. Present `picker.view` in a sheet.', `const picker = new UIColorPickerViewController();
picker.selectedColor = '#ff9500';
picker.delegate = { colorPickerViewControllerDidSelectColor: (p, color, continuously) => (well.style.background = color) };
sheet.append(picker.view);`),
  render: () => {
    const well = document.createElement('div'); well.style.cssText = 'height:32px;margin:12px 16px;border-radius:8px;background:#ff9500';
    const picker = new UIColorPickerViewController();
    picker.selectedColor = '#ff9500';
    picker.delegate = { colorPickerViewControllerDidSelectColor: (_p, c) => { well.style.background = c; } };
    return html`<div style="max-width:380px">${well}${picker.view}</div>`;
  },
};

export const FontPicker: StoryObj = {
  parameters: doc('UIFontPickerViewController: a searchable family list. The web cannot list installed fonts, so pass `families`.', `const picker = new UIFontPickerViewController({ displayUsingSystemFont: false });
picker.delegate = { fontPickerViewControllerDidPickFont: (p, font) => (label.style.fontFamily = font.family) };
sheet.append(picker.view);`),
  render: () => {
    const sample = document.createElement('p'); sample.textContent = 'The quick brown fox'; sample.style.cssText = 'padding:0 16px;font-size:22px';
    const picker = new UIFontPickerViewController();
    picker.delegate = { fontPickerViewControllerDidPickFont: (_p, f) => { sample.style.fontFamily = `'${f.family}'`; } };
    return html`<div style="max-width:380px;height:420px;overflow:auto">${sample}${picker.view}</div>`;
  },
};

export const PrintInteraction: StoryObj = {
  parameters: doc('UIPrintInteractionController: `present()` shows the kit-drawn Options sheet (Printer, Copies, Paper Size, Orientation, Scaling, Layout; card 113); Print opens the browser print dialog for the item, Cancel reports `completed = false`.', `const print = UIPrintInteractionController.shared;
print.printInfo = { ...print.printInfo, jobName: 'Report' };
print.printingItem = '<h1>Report</h1><p>Hello</p>';
print.present(true, (c, completed, error) => {});`),
  render: () => {
    const out = document.createElement('p');
    return html`<ui-button configuration="filled" title="Print" @click=${() => {
      const print = UIPrintInteractionController.shared;
      print.printInfo = { ...print.printInfo, jobName: 'Report' };
      print.printingItem = '<h1>Report</h1><p>Printed from uikit-lit.</p>';
      void print.present(true, (_c, ok, err) => log(out, ok ? 'Completed' : `Failed: ${err?.message}`));
    }}></ui-button>${out}`;
  },
};

export const DocumentLifecycle: StoryObj = {
  parameters: doc('UIDocument: open / change / autosave / close with state changes; saves download when no file handle is set.', `class Note extends UIDocument<string> {
  text = '';
  override contents() { return this.text; }
  override async load(from: Blob) { this.text = await from.text(); }
}
const note = new Note('note.txt');
await note.open();
note.text = 'Hello'; note.updateChangeCount('change');   // autosaves after autosaveDelay
await note.close();`),
  render: () => {
    class Note extends UIDocument<string> { text = ''; override contents() { return this.text; } }
    const note = new Note('note.txt');
    note.autosaveDelay = 800;
    const out = document.createElement('p');
    const show = () => log(out, `state: ${note.documentState.join(', ')}; unsaved: ${note.hasUnsavedChanges}`);
    note.onStateChange = show;
    show();
    const el = document.createElement('div');
    render(html`<textarea rows="4" style="width:100%" @input=${(e: Event) => { note.text = (e.target as HTMLTextAreaElement).value; note.updateChangeCount('change'); show(); }}></textarea>
      <ui-button configuration="filled" title="Open" @click=${() => note.open()}></ui-button>
      <ui-button configuration="gray" title="Close (saves)" @click=${() => note.close()}></ui-button>${out}`, el);
    return el;
  },
};

export const AccessibilityAudit: StoryObj = {
  parameters: doc('performAccessibilityAudit: walks an element tree (through shadow roots) for missing labels, small hit regions and low contrast.', `const issues = performAccessibilityAudit(root, { auditTypes: ['elementDescription', 'hitRegion', 'contrast'] });
issues.forEach((i) => console.warn(i.auditType, i.compactDescription, i.element));`),
  render: () => {
    const out = document.createElement('pre');
    const host = document.createElement('div');
    render(html`<button style="width:20px;height:20px"></button> <button aria-label="Fine" style="width:44px;height:44px">OK</button>`, host);
    queueMicrotask(() => {
      document.body.append(host); host.style.display = 'contents';
      const issues = performAccessibilityAudit(host);
      log(out, issues.map((i) => `${i.auditType}: ${i.detailedDescription}`).join('\n') || 'No issues');
      host.remove();
    });
    return html`<p>Audit of a two-button sample:</p>${out}`;
  },
};
