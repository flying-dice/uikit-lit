/**
 * System pickers that are OS UI on iOS and a native file chooser on the web.
 *
 *   const picker = new UIImagePickerController();
 *   picker.sourceType = 'photoLibrary';
 *   picker.delegate = { imagePickerControllerDidFinishPickingMediaWithInfo: (p, info) => use(info.originalImage) };
 *   await picker.present();
 *
 *   const docs = new UIDocumentPickerViewController({ forOpeningContentTypes: [UTType.pdf, UTType.plainText] });
 *   docs.allowsMultipleSelection = true;
 *   docs.delegate = { documentPickerDidPickDocumentsAt: (p, files) => import(files) };
 *   await docs.present();
 *
 * The chooser is an `<input type=file>` (accept built from the UTTypes); cancel maps to the delegate's
 * didCancel. `present()` must run inside a user gesture, as the browser requires.
 */

/** UTType (UniformTypeIdentifiers): identifier, MIME type and filename extensions. */
export class UTType {
  constructor(readonly identifier: string, readonly preferredMIMEType: string | null, readonly filenameExtensions: string[]) {}
  static readonly item = new UTType('public.item', null, []);
  static readonly data = new UTType('public.data', null, []);
  static readonly content = new UTType('public.content', null, []);
  static readonly image = new UTType('public.image', 'image/*', []);
  static readonly jpeg = new UTType('public.jpeg', 'image/jpeg', ['jpg', 'jpeg']);
  static readonly png = new UTType('public.png', 'image/png', ['png']);
  static readonly gif = new UTType('com.compuserve.gif', 'image/gif', ['gif']);
  static readonly heic = new UTType('public.heic', 'image/heic', ['heic']);
  static readonly movie = new UTType('public.movie', 'video/*', []);
  static readonly mpeg4Movie = new UTType('public.mpeg-4', 'video/mp4', ['mp4']);
  static readonly audio = new UTType('public.audio', 'audio/*', []);
  static readonly mp3 = new UTType('public.mp3', 'audio/mpeg', ['mp3']);
  static readonly pdf = new UTType('com.adobe.pdf', 'application/pdf', ['pdf']);
  static readonly plainText = new UTType('public.plain-text', 'text/plain', ['txt']);
  static readonly text = new UTType('public.text', 'text/*', []);
  static readonly json = new UTType('public.json', 'application/json', ['json']);
  static readonly commaSeparatedText = new UTType('public.comma-separated-values-text', 'text/csv', ['csv']);
  static readonly html = new UTType('public.html', 'text/html', ['html', 'htm']);
  static readonly zip = new UTType('public.zip-archive', 'application/zip', ['zip']);
  static readonly folder = new UTType('public.folder', null, []);
  /** UTType(filenameExtension:) */
  static fromFilenameExtension(ext: string): UTType | null {
    const e = ext.replace(/^\./, '').toLowerCase();
    const known = Object.values(UTType).filter((v): v is UTType => v instanceof UTType);
    return known.find((t) => t.filenameExtensions.includes(e)) ?? null;
  }
}

/** The `accept` attribute for content types: MIME types and dotted extensions; empty means any file. */
export function acceptAttribute(types: UTType[]): string {
  const parts: string[] = [];
  for (const t of types) {
    if (!t.preferredMIMEType && !t.filenameExtensions.length) return '';  // public.item / public.data: anything
    if (t.preferredMIMEType) parts.push(t.preferredMIMEType);
    else t.filenameExtensions.forEach((e) => parts.push(`.${e}`));
  }
  return [...new Set(parts)].join(',');
}

/** Opens the browser's file chooser; resolves with the chosen files, or [] on cancel. */
export function chooseFiles(options: { accept: string; multiple: boolean; capture?: 'user' | 'environment' }): Promise<File[]> {
  return new Promise((resolve) => {
    const input = document.createElement('input');
    input.type = 'file';
    if (options.accept) input.accept = options.accept;
    input.multiple = options.multiple;
    if (options.capture) input.setAttribute('capture', options.capture);
    input.style.display = 'none';
    input.addEventListener('change', () => { resolve([...(input.files ?? [])]); input.remove(); });
    input.addEventListener('cancel', () => { resolve([]); input.remove(); });
    document.body.append(input);
    input.click();
  });
}

// ── UIImagePickerController ──────────────────────────────────────────────────

export type UIImagePickerControllerSourceType = 'photoLibrary' | 'camera' | 'savedPhotosAlbum';
export type UIImagePickerControllerMediaType = 'public.image' | 'public.movie';
export type UIImagePickerControllerCameraDevice = 'rear' | 'front';

export interface UIImagePickerControllerInfo {
  mediaType: UIImagePickerControllerMediaType;
  /** UIImagePickerController.InfoKey.originalImage: an object URL for the image (revoke when done). */
  originalImage?: string;
  /** UIImagePickerController.InfoKey.mediaURL for movies. */
  mediaURL?: string;
  /** The picked file (the web's stand-in for imageURL / phAsset). */
  file: File;
}

export interface UIImagePickerControllerDelegate {
  imagePickerControllerDidFinishPickingMediaWithInfo?(picker: UIImagePickerController, info: UIImagePickerControllerInfo): void;
  imagePickerControllerDidCancel?(picker: UIImagePickerController): void;
}

export class UIImagePickerController {
  sourceType: UIImagePickerControllerSourceType = 'photoLibrary';
  mediaTypes: UIImagePickerControllerMediaType[] = ['public.image'];
  cameraDevice: UIImagePickerControllerCameraDevice = 'rear';
  allowsEditing = false;
  delegate: UIImagePickerControllerDelegate | null = null;
  /** Injectable chooser (tests, custom UI). */
  chooser: typeof chooseFiles = chooseFiles;

  /** +[UIImagePickerController isSourceTypeAvailable:] — the camera needs a capture-capable device. */
  static isSourceTypeAvailable(type: UIImagePickerControllerSourceType): boolean {
    if (type !== 'camera') return typeof document !== 'undefined';
    return typeof navigator !== 'undefined' && !!navigator.mediaDevices;
  }
  static availableMediaTypes(_source: UIImagePickerControllerSourceType): UIImagePickerControllerMediaType[] { return ['public.image', 'public.movie']; }

  get accept(): string {
    return this.mediaTypes.map((m) => (m === 'public.image' ? 'image/*' : 'video/*')).join(',');
  }

  /** present(_:animated:) — resolves after the delegate has been told. */
  async present(): Promise<void> {
    const files = await this.chooser({
      accept: this.accept, multiple: false,
      capture: this.sourceType === 'camera' ? (this.cameraDevice === 'front' ? 'user' : 'environment') : undefined,
    });
    const file = files[0];
    if (!file) { this.delegate?.imagePickerControllerDidCancel?.(this); return; }
    const isMovie = file.type.startsWith('video/');
    const url = typeof URL !== 'undefined' && URL.createObjectURL ? URL.createObjectURL(file) : '';
    const info: UIImagePickerControllerInfo = isMovie
      ? { mediaType: 'public.movie', mediaURL: url, file }
      : { mediaType: 'public.image', originalImage: url, file };
    this.delegate?.imagePickerControllerDidFinishPickingMediaWithInfo?.(this, info);
  }
}

// ── UIDocumentPickerViewController ───────────────────────────────────────────

export interface UIDocumentPickerDelegate {
  documentPickerDidPickDocumentsAt?(picker: UIDocumentPickerViewController, urls: File[]): void;
  documentPickerWasCancelled?(picker: UIDocumentPickerViewController): void;
}

export class UIDocumentPickerViewController {
  allowsMultipleSelection = false;
  shouldShowFileExtensions = false;
  directoryURL: string | null = null;
  delegate: UIDocumentPickerDelegate | null = null;
  readonly contentTypes: UTType[];
  readonly mode: 'open' | 'export';
  readonly exportURLs: Blob[];
  chooser: typeof chooseFiles = chooseFiles;
  /** Show the kit-drawn document browser first (a browser with a DOM); false opens the file chooser directly. */
  static showsBrowserSheet = true;

  /** init(forOpeningContentTypes:) or init(forExporting:) */
  constructor(init: { forOpeningContentTypes: UTType[] } | { forExporting: Blob[] }) {
    if ('forExporting' in init) { this.mode = 'export'; this.exportURLs = init.forExporting; this.contentTypes = []; }
    else { this.mode = 'open'; this.contentTypes = init.forOpeningContentTypes; this.exportURLs = []; }
  }

  get accept(): string { return acceptAttribute(this.contentTypes); }

  async present(options: { filename?: string } = {}): Promise<void> {
    if (this.mode === 'export') {
      // No folder chooser on the web: exporting is a download per item, then the delegate hears about it.
      const files = this.exportURLs.map((b, i) => (b instanceof File ? b : new File([b], options.filename ?? `export-${i + 1}`)));
      for (const f of files) downloadBlob(f, f.name);
      this.delegate?.documentPickerDidPickDocumentsAt?.(this, files);
      return;
    }
    if (UIDocumentPickerViewController.showsBrowserSheet && typeof document !== 'undefined') {
      // The kit-drawn browser (organisms/os-sheets.ts) is the visual layer; the Browse tab is the user gesture that opens
      // the real file chooser, and Cancel is the delegate's documentPickerWasCancelled.
      const { presentOSSheet } = await import('../components/organisms/os-sheets.js');
      const view = document.createElement('ui-document-picker-view');
      let files: File[] | null = null;
      let sheet: { dismiss(): void } | null = null;
      await new Promise<void>((resolve) => {
        view.addEventListener('cancel', () => { sheet?.dismiss(); });
        view.addEventListener('tab', (e) => {
          if ((e as CustomEvent<number>).detail !== 2) { view.heading = ['Recents', 'Shared', 'Browse'][(e as CustomEvent<number>).detail] ?? 'Recents'; return; }
          void this.chooser({ accept: this.accept, multiple: this.allowsMultipleSelection }).then((f) => { files = f; sheet?.dismiss(); });
        });
        const presented = presentOSSheet(view, { detent: 'large', shadow: true });
        sheet = presented.sheet;
        void presented.dismissed.then(resolve);
      });
      if (files && (files as File[]).length) this.delegate?.documentPickerDidPickDocumentsAt?.(this, files);
      else this.delegate?.documentPickerWasCancelled?.(this);
      return;
    }
    const files = await this.chooser({ accept: this.accept, multiple: this.allowsMultipleSelection });
    if (!files.length) this.delegate?.documentPickerWasCancelled?.(this);
    else this.delegate?.documentPickerDidPickDocumentsAt?.(this, files);
  }
}

/** The download fallback used by exports, UIDocument and printing-to-file. */
export function downloadBlob(blob: Blob, filename: string) {
  if (typeof document === 'undefined') return;
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 0);
}
