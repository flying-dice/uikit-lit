/**
 * UIActivityViewController (UIActivityViewController.h): the share sheet. On the web it uses the Web Share API
 * (`navigator.share`) when the activity items are plain strings / URLs and the app adds no custom activities; otherwise,
 * or when the browser has no Web Share, it presents a kit-drawn action sheet listing the activities (Copy, plus
 * `applicationActivities`). Completion semantics follow UIKit: `completionWithItemsHandler(activityType, completed,
 * returnedItems, error)` runs once, with `completed` false and a null activityType when the user cancels.
 *
 *   const vc = new UIActivityViewController([ 'MOB-4: Fix the crash', 'https://example.com/MOB-4' ]);
 *   vc.excludedActivityTypes = [UIActivity.ActivityType.copyToPasteboard];
 *   vc.completionWithItemsHandler = (type, completed) => console.log(type, completed);
 *   vc.present();
 *
 * In a browser the visual layer is a kit-drawn share sheet (organisms/os-sheets.ts): link-preview header, an app row
 * (Messages, Mail, More), a row per activity (Copy, applicationActivities) and Edit Actions. It is fitted to a whole-screen
 * UIKit snapshot (harness fixture activity-sheet, card 072). The mechanism stays native where it exists: More opens the
 * Web Share sheet, Messages and Mail open sms: / mailto:, Copy writes the pasteboard. Without a DOM (tests, Node) the
 * sheet is skipped: navigator.share runs directly, or `sheetPresenter` decides.
 */
import { UIPasteboard } from './pasteboard.js';

export type UIActivityType = string;
export type UIActivityItem = string | { url: string } | { text: string } | unknown;

/** UIActivity: subclass for a custom activity (applicationActivities). */
export class UIActivity {
  /** UIActivity.ActivityType */
  static readonly ActivityType = {
    copyToPasteboard: 'com.apple.UIKit.activity.CopyToPasteboard',
    message: 'com.apple.UIKit.activity.Message',
    mail: 'com.apple.UIKit.activity.Mail',
    print: 'com.apple.UIKit.activity.Print',
    airDrop: 'com.apple.UIKit.activity.AirDrop',
    saveToCameraRoll: 'com.apple.UIKit.activity.SaveToCameraRoll',
  } as const;
  /** activityType: identifies the activity in the completion handler and excludedActivityTypes. */
  get activityType(): UIActivityType | null { return null; }
  get activityTitle(): string | null { return null; }
  /** activityImage: an SF Symbol name here. */
  get activityImage(): string | null { return null; }
  canPerform(_withActivityItems: UIActivityItem[]): boolean { return true; }
  prepare(_withActivityItems: UIActivityItem[]): void {}
  /** perform(): do the work, then call activityDidFinish(true | false). */
  perform(): void { this.activityDidFinish(true); }
  activityDidFinish(completed: boolean) { this.finish?.(completed); }
  /** Set by the view controller while the activity runs. */
  finish: ((completed: boolean) => void) | null = null;
}

class CopyActivity extends UIActivity {
  #items: UIActivityItem[] = [];
  override get activityType() { return UIActivity.ActivityType.copyToPasteboard; }
  override get activityTitle() { return 'Copy'; }
  override get activityImage() { return 'doc.on.doc'; }
  override canPerform(items: UIActivityItem[]) { return items.some((i) => typeof i === 'string'); }
  override prepare(items: UIActivityItem[]) { this.#items = items; }
  override perform() {
    UIPasteboard.general.strings = this.#items.filter((i): i is string => typeof i === 'string');
    this.activityDidFinish(true);
  }
}

export type UIActivityCompletion = (activityType: UIActivityType | null, completed: boolean, returnedItems: unknown[] | null, error: Error | null) => void;

/** Presents the fallback sheet; resolves with the chosen activity or null when cancelled. Replaceable (tests, hosts). */
export type UIActivitySheetPresenter = (title: string, activities: UIActivity[], items?: UIActivityItem[]) => Promise<UIActivity | 'more' | 'message' | 'mail' | null>;

export class UIActivityViewController {
  activityItems: UIActivityItem[];
  applicationActivities: UIActivity[];
  excludedActivityTypes: UIActivityType[] = [];
  completionWithItemsHandler: UIActivityCompletion | null = null;
  /** The sheet presenter; defaults to the kit-drawn share sheet. */
  static sheetPresenter: UIActivitySheetPresenter = defaultSheetPresenter;
  /** The share sheet's title, as shown above the fallback list. */
  title = 'Share';
  #presenting = false;

  constructor(activityItems: UIActivityItem[], applicationActivities: UIActivity[] = []) {
    this.activityItems = activityItems;
    this.applicationActivities = applicationActivities;
  }

  /** The activities the sheet offers: system Copy plus applicationActivities, minus excluded and ones that can't handle the items. */
  get availableActivities(): UIActivity[] {
    return [new CopyActivity(), ...this.applicationActivities]
      .filter((a) => !(a.activityType && this.excludedActivityTypes.includes(a.activityType)) && a.canPerform(this.activityItems));
  }

  get #canUseWebShare() {
    if (typeof navigator === 'undefined' || typeof navigator.share !== 'function') return false;
    if (this.applicationActivities.length) return false;
    return this.activityItems.length > 0 && this.activityItems.every((i) => typeof i === 'string' || (typeof i === 'object' && i !== null && ('url' in i || 'text' in i)));
  }

  /** present(_:animated:completion:) — resolves when the sheet is dismissed and completionWithItemsHandler has run. */
  async present(): Promise<void> {
    if (this.#presenting) return;
    this.#presenting = true;
    try {
      const visual = typeof document !== 'undefined' && UIActivityViewController.sheetPresenter === defaultSheetPresenter;
      if (this.#canUseWebShare && !visual) await this.#webShare(); else await this.#fallback();
    } finally { this.#presenting = false; }
  }

  async #webShare() {
    const data: ShareData = {};
    const texts: string[] = [];
    for (const i of this.activityItems) {
      if (typeof i === 'string') { if (/^https?:\/\//.test(i) && !data.url) data.url = i; else texts.push(i); }
      else if (typeof i === 'object' && i && 'url' in i) data.url ??= String((i as { url: string }).url);
      else if (typeof i === 'object' && i && 'text' in i) texts.push(String((i as { text: string }).text));
    }
    if (texts.length) data.text = texts.join('\n');
    try {
      await navigator.share(data);
      this.completionWithItemsHandler?.('com.apple.UIKit.activity.WebShare', true, null, null);
    } catch (e) {
      // AbortError is the user cancelling the system sheet.
      if ((e as Error)?.name === 'AbortError') this.completionWithItemsHandler?.(null, false, null, null);
      else this.completionWithItemsHandler?.(null, false, null, e as Error);
    }
  }

  async #fallback() {
    const activities = this.availableActivities;
    const chosen = await UIActivityViewController.sheetPresenter(this.title, activities, this.activityItems);
    if (!chosen) { this.completionWithItemsHandler?.(null, false, null, null); return; }
    if (chosen === 'more') { await this.#webShare(); return; }
    if (chosen === 'message' || chosen === 'mail') {
      const text = this.activityItems.filter((i): i is string => typeof i === 'string').join('\n');
      const url = chosen === 'mail' ? `mailto:?body=${encodeURIComponent(text)}` : `sms:&body=${encodeURIComponent(text)}`;
      if (typeof window !== 'undefined') window.open(url, '_self');
      this.completionWithItemsHandler?.(UIActivity.ActivityType[chosen], true, null, null);
      return;
    }
    await new Promise<void>((resolve) => {
      chosen.finish = (completed) => {
        chosen.finish = null;
        this.completionWithItemsHandler?.(chosen.activityType, completed, null, null);
        resolve();
      };
      try { chosen.prepare(this.activityItems); chosen.perform(); }
      catch (e) { chosen.finish?.(false); void e; }
    });
  }
}

async function defaultSheetPresenter(title: string, activities: UIActivity[], items: UIActivityItem[] = []): Promise<UIActivity | 'more' | 'message' | 'mail' | null> {
  const { presentOSSheet } = await import('../components/organisms/os-sheets.js');
  const strings = items.filter((i): i is string => typeof i === 'string');
  const urlText = strings.find((t) => /^https?:\/\//.test(t)) ?? items.map((i) => (typeof i === 'object' && i && 'url' in i ? String((i as { url: string }).url) : '')).find(Boolean);
  const host = urlText ? (() => { try { return new URL(urlText).host; } catch { return urlText; } })() : '';
  const text = strings.find((t) => !/^https?:\/\//.test(t));
  const canShare = typeof navigator !== 'undefined' && typeof navigator.share === 'function';
  return new Promise((resolve) => {
    const view = document.createElement('ui-activity-sheet-view');
    view.heading = urlText ? host : text ?? title;
    view.subheading = urlText ? urlText.replace(/^https?:\/\//, '') : '';
    view.headerImage = urlText ? 'safari' : null;
    view.apps = [{ title: 'Messages', icon: 'messages' as const }, { title: 'Mail', icon: 'mail' as const }, ...(canShare ? [{ title: 'More', icon: 'more' as const }] : [])];
    view.rows = activities.map((a) => ({ title: a.activityTitle ?? '', image: a.activityImage }));
    let done = false;
    const finish = (v: UIActivity | 'more' | 'message' | 'mail' | null) => { if (done) return; done = true; sheet.dismiss(); resolve(v); };
    view.addEventListener('close', () => finish(null));
    view.addEventListener('row', (e) => finish(activities[view.rows.indexOf((e as CustomEvent).detail)] ?? null));
    view.addEventListener('app', (e) => { const t = (e as CustomEvent).detail.icon; finish(t === 'more' ? 'more' : t); });
    const { sheet, dismissed } = presentOSSheet(view, { detent: 464 });
    void dismissed.then(() => finish(null));
  });
}
