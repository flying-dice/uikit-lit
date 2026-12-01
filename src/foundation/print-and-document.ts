/**
 * UIPrintInteractionController and UIDocument.
 *
 *   const print = UIPrintInteractionController.shared;
 *   print.printInfo = { jobName: 'Report', outputType: 'general' };
 *   print.printingItem = reportElement;           // an element (or HTML string) to print
 *   print.present(true, (controller, completed, error) => {});
 *
 *   class Note extends UIDocument<string> {
 *     text = '';
 *     override contents() { return this.text; }
 *     override async load(fromContents: Blob) { this.text = await fromContents.text(); }
 *   }
 *   const doc = new Note('note.txt');
 *   await doc.open(); doc.text = 'hi'; doc.updateChangeCount('change');  // autosaves after autosaveDelay
 *   await doc.close();
 */
import { downloadBlob } from './system-pickers.js';

// ── UIPrintInteractionController ─────────────────────────────────────────────

export interface UIPrintInfo { jobName: string; outputType: 'general' | 'photo' | 'grayscale'; orientation: 'portrait' | 'landscape'; duplex: 'none' | 'longEdge' | 'shortEdge' }
export type UIPrintCompletionHandler = (controller: UIPrintInteractionController, completed: boolean, error: Error | null) => void;
export type PrintingItem = HTMLElement | string | Blob;

export class UIPrintInteractionController {
  static readonly shared = new UIPrintInteractionController();
  /** +[UIPrintInteractionController isPrintingAvailable] */
  static get isPrintingAvailable(): boolean { return typeof window !== 'undefined' && typeof window.print === 'function'; }
  printInfo: UIPrintInfo = { jobName: '', outputType: 'general', orientation: 'portrait', duplex: 'none' };
  printingItem: PrintingItem | null = null;
  printingItems: PrintingItem[] | null = null;
  /** Show the kit-drawn Options sheet before printing (needs a DOM); false prints straight away. */
  static showsOptionsSheet = true;
  /** Injectable for tests. */
  printer: () => void = () => window.print();

  /** present(animated:completionHandler:) — prints the item(s) through window.print() in an isolated frame. */
  async present(_animated = true, completionHandler?: UIPrintCompletionHandler): Promise<boolean> {
    const items = this.printingItems ?? (this.printingItem ? [this.printingItem] : []);
    if (!items.length) {
      completionHandler?.(this, false, new Error('No printing item'));
      return false;
    }
    if (UIPrintInteractionController.showsOptionsSheet && typeof document !== 'undefined') {
      // The kit-drawn Options sheet is the visual layer; Print runs the browser's print dialog (a user gesture).
      const { presentOSSheet } = await import('../components/organisms/os-sheets.js');
      const view = document.createElement('ui-print-options-view');
      view.printer = 'Browser Print Dialog';
      view.canPrint = true;
      view.orientation = this.printInfo.orientation;
      let sheet: { dismiss(): void } | null = null;
      let confirmed = false;
      await new Promise<void>((resolve) => {
        view.addEventListener('cancel', () => sheet?.dismiss());
        view.addEventListener('print', () => { confirmed = true; this.printInfo.orientation = view.orientation; sheet?.dismiss(); });
        const presented = presentOSSheet(view, { detent: 'large' });
        sheet = presented.sheet;
        void presented.dismissed.then(resolve);
      });
      if (!confirmed) { completionHandler?.(this, false, null); return false; }
    }
    const previousTitle = typeof document !== 'undefined' ? document.title : '';
    let frame: HTMLIFrameElement | null = null;
    try {
      if (typeof document !== 'undefined' && this.printInfo.jobName) document.title = this.printInfo.jobName;
      if (typeof document !== 'undefined') frame = await this.mount(items);
      this.printer();
      completionHandler?.(this, true, null);
      return true;
    } catch (e) {
      completionHandler?.(this, false, e as Error);
      return false;
    } finally {
      if (typeof document !== 'undefined') document.title = previousTitle;
      frame?.remove();
    }
  }

  private async mount(items: PrintingItem[]): Promise<HTMLIFrameElement | null> {
    // Elements print in place (the page's print stylesheet decides); strings and blobs print from a hidden frame.
    const html = items.filter((i): i is string | Blob => !(typeof HTMLElement !== 'undefined' && i instanceof HTMLElement));
    if (!html.length) return null;
    const frame = document.createElement('iframe');
    frame.style.cssText = 'position:fixed;width:0;height:0;border:0;';
    frame.srcdoc = (await Promise.all(html.map((h) => (typeof h === 'string' ? h : h.text())))).join('');
    document.body.append(frame);
    await new Promise<void>((r) => { frame!.onload = () => r(); });
    return frame;
  }
}

// ── UIDocument ───────────────────────────────────────────────────────────────

export type UIDocumentState = 'normal' | 'closed' | 'inConflict' | 'savingError' | 'editingDisabled' | 'progressAvailable';
export type UIDocumentSaveOperation = 'forCreating' | 'forOverwriting';

export interface UIDocumentFileHandle {
  getFile(): Promise<File>;
  createWritable(): Promise<{ write(data: Blob): Promise<void>; close(): Promise<void> }>;
}

/**
 * Subclass and override contents(forType:) and load(fromContents:ofType:), as in UIKit. Saves go to the File System
 * Access handle when one is set (`fileHandle`), else download the file.
 */
export class UIDocument<Model = unknown> {
  fileHandle: UIDocumentFileHandle | null = null;
  fileModificationDate: Date | null = null;
  hasUnsavedChanges = false;
  documentState: UIDocumentState[] = ['closed'];
  /** UIDocument.autosavingFileType */
  autosaveDelay = 1000;
  /** Observers of documentState changes (UIDocument.stateChangedNotification). */
  onStateChange: ((doc: UIDocument<Model>) => void) | null = null;
  model: Model | null = null;
  private autosaveTimer: ReturnType<typeof setTimeout> | null = null;

  constructor(public fileURL: string) {}

  get localizedName(): string { return this.fileURL.replace(/\.[^.]+$/, ''); }
  get fileType(): string { return this.fileURL.split('.').pop() ?? ''; }
  get isOpen(): boolean { return !this.documentState.includes('closed'); }

  /** contents(forType:) — override; return the bytes to save. */
  contents(_forType: string): Blob | string { return ''; }
  /** load(fromContents:ofType:) — override; read the bytes (throw to fail the open). */
  async load(_fromContents: Blob, _ofType: string): Promise<void> {}
  handleError(_error: Error, _userInteractionPermitted: boolean) {}

  private setState(state: UIDocumentState[]) {
    this.documentState = state;
    this.onStateChange?.(this);
  }

  /** open(completionHandler:) */
  async open(): Promise<boolean> {
    try {
      if (this.fileHandle) {
        const file = await this.fileHandle.getFile();
        this.fileModificationDate = new Date(file.lastModified);
        await this.load(file, this.fileType);
      }
      this.setState(['normal']);
      return true;
    } catch (e) {
      this.handleError(e as Error, false);
      return false;
    }
  }

  /** updateChangeCount(_:) — .done clears, anything else marks dirty and schedules the autosave. */
  updateChangeCount(kind: 'done' | 'change' | 'undo' | 'redo' | 'cleared') {
    if (kind === 'done' || kind === 'cleared') {
      this.hasUnsavedChanges = false;
      if (this.autosaveTimer) clearTimeout(this.autosaveTimer);
      this.autosaveTimer = null;
      return;
    }
    this.hasUnsavedChanges = true;
    if (this.isOpen && !this.autosaveTimer) {
      this.autosaveTimer = setTimeout(() => { this.autosaveTimer = null; void this.autosave(); }, this.autosaveDelay);
    }
  }

  /** autosave(completionHandler:) */
  async autosave(): Promise<boolean> {
    if (!this.hasUnsavedChanges) return true;
    return this.save('forOverwriting');
  }

  /** save(to:for:completionHandler:) */
  async save(_operation: UIDocumentSaveOperation = 'forOverwriting'): Promise<boolean> {
    try {
      const data = this.contents(this.fileType);
      const blob = typeof data === 'string' ? new Blob([data]) : data;
      if (this.fileHandle) {
        const w = await this.fileHandle.createWritable();
        await w.write(blob);
        await w.close();
        this.fileModificationDate = new Date();
      } else {
        downloadBlob(blob, this.fileURL);
      }
      this.updateChangeCount('done');
      this.setState(this.isOpen ? ['normal'] : this.documentState);
      return true;
    } catch (e) {
      this.setState([...this.documentState.filter((s) => s !== 'savingError'), 'savingError']);
      this.handleError(e as Error, false);
      return false;
    }
  }

  /** close(completionHandler:) — saves pending changes first. */
  async close(): Promise<boolean> {
    if (this.autosaveTimer) { clearTimeout(this.autosaveTimer); this.autosaveTimer = null; }
    const ok = this.hasUnsavedChanges ? await this.save('forOverwriting') : true;
    this.setState(['closed']);
    return ok;
  }

  /** Marks the document as conflicting with a newer version on disk (UIDocument.State.inConflict). */
  markConflict() { this.setState([...this.documentState, 'inConflict']); }
  resolveConflict() { this.setState(this.documentState.filter((s) => s !== 'inConflict')); }
}
