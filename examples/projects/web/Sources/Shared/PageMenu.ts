import {
  UIAccessibility, UIAccessibilityCustomAction, UIAction, UIAlertAction, UIAlertController, UIMenu, UIPasteboard,
  type UIBarButtonItem, type UIMenuElement, type UIViewController, type UndoManager,
} from 'uikit-lit';
import type { Page } from '../Model/Page.js';
import type { UUID } from '../Model/StoreDocument.js';
import type { Store } from '../Store/Store.js';
import { MarkdownRenderer } from './MarkdownRenderer.js';
import { PageTreeExpansion } from './PageTreeExpansion.js';
import { SheetPresentation } from './SheetPresentation.js';
import { TextInputAlert } from './TextInputAlert.js';
import { PageViewController } from '../Screens/Page/PageViewController.js';
import { MovePageViewController } from '../Screens/MovePage/MovePageViewController.js';

/**
 * The page menu (§4.13), used by the Pages tree, Project Home, Recent, Search and the Page
 * screen. §0 replaces **Share…** with **Copy as Markdown** and defers Open in New Window; the
 * Page screen adds **Rename…** (an alert, since §0 defers the title menu's inline rename).
 */
export abstract class PageMenu {
  static make(page: Page, options: { store: Store; undoManager: UndoManager | null; handlers: PageMenu.Handlers }): UIMenu {
    const { store, undoManager, handlers } = options;
    const siblings = store.childPages(page.parentId, { inProject: page.projectId });
    const found = siblings.findIndex((sibling) => sibling.id === page.id);
    const index = found >= 0 ? found : 0;
    const first: UIMenuElement[] = [];
    const open = handlers.open;
    if (open) {
      first.push(new UIAction({ title: 'Open', image: 'arrow.right.circle', handler: () => open() }));
    }
    first.push(new UIAction({ title: 'New Child Page', image: 'doc.badge.plus', handler: () => handlers.newChild() }));
    const rename = handlers.rename;
    if (rename) {
      first.push(new UIAction({ title: 'Rename…', image: 'pencil', handler: () => rename() }));
    }
    return new UIMenu({ children: [
      new UIMenu({ options: ['displayInline'], children: first }),
      new UIMenu({ options: ['displayInline'], children: [
        new UIAction({ title: 'Move…', image: 'folder', handler: () => handlers.move() }),
        new UIAction({ title: 'Move Up', image: 'arrow.up', attributes: index === 0 ? ['disabled'] : [], handler: () => {
          store.movePage(page.id, { bySiblings: -1, undoManager });
        } }),
        new UIAction({ title: 'Move Down', image: 'arrow.down',
          attributes: index === siblings.length - 1 ? ['disabled'] : [], handler: () => {
            store.movePage(page.id, { bySiblings: 1, undoManager });
          } }),
      ] }),
      new UIMenu({ options: ['displayInline'], children: [
        new UIAction({ title: 'Copy as Markdown', image: 'doc.plaintext', handler: () => {
          UIPasteboard.general.string = PageMenu.markdown(page);
        } }),
        new UIAction({ title: 'Copy Link', image: 'link', handler: () => {
          UIPasteboard.general.string = PageMenu.link(page);
        } }),
      ] }),
      new UIMenu({ options: ['displayInline'], children: [
        new UIAction({ title: 'Delete Page', image: 'trash', attributes: ['destructive'], handler: () => handlers.delete() }),
      ] }),
    ] });
  }

  /** `# Title` plus the body. */
  static markdown(page: Page): string {
    return page.bodyMarkdown.length === 0 ? `# ${page.title}` : `# ${page.title}\n\n${page.bodyMarkdown}`;
  }

  /** `[Title](projects://page/<uuid>)`. */
  static link(page: Page): string {
    return `[${page.title}](${MarkdownRenderer.pageURL(page.id) ?? ''})`;
  }

  /**
   * A leaf page is deleted at once, with undo. A page with children asks first: "Delete
   * Architecture and its 2 child pages?" with **Delete 3 Pages** (§4.13).
   */
  static confirmDelete(pageID: UUID, options: {
    from: UIViewController; sourceView?: HTMLElement | null; sourceItem?: UIBarButtonItem | null; store: Store;
    completion?: ((deleted: boolean) => void) | null;
  }) {
    const { from: presenter, store } = options;
    const sourceView = options.sourceView ?? null;
    const sourceItem = options.sourceItem ?? null;
    const completion = options.completion ?? null;
    const page = store.page(pageID);
    if (!page) { completion?.(false); return; }
    const children = store.descendantPages(pageID).length;
    const undoManager = presenter.undoManager;
    if (children <= 0) {
      store.deletePage(pageID, { undoManager });
      completion?.(true);
      return;
    }
    const sheet = new UIAlertController({ title: `Delete ${page.title} and its ${children} child ${children === 1 ? 'page' : 'pages'}?`,
      message: null, preferredStyle: 'actionSheet' });
    sheet.addAction(new UIAlertAction({ title: `Delete ${children + 1} Pages`, style: 'destructive', handler: () => {
      store.deletePage(pageID, { undoManager });
      completion?.(true);
    } }));
    sheet.addAction(new UIAlertAction({ title: 'Cancel', style: 'cancel', handler: () => { completion?.(false); } }));
    if (sourceItem) {
      sheet.popoverPresentationController.sourceItem = sourceItem;
    } else {
      sheet.popoverPresentationController.sourceView = sourceView ?? presenter.view;
    }
    void presenter.present(sheet, true);
  }

  /**
   * The New Page alert (§4.13): "New Page", or "New Child Page" with "Inside Architecture".
   * **Create** appends the page, expands its parent and pushes the Page screen in edit mode.
   */
  static presentNewPageAlert(options: { in: UUID; parentID: UUID | null; from: UIViewController; store: Store }) {
    const { in: projectID, parentID, from: presenter, store } = options;
    const parent = parentID === null ? null : store.page(parentID);
    const alert = TextInputAlert.make({ title: parent === null ? 'New Page' : 'New Child Page',
      message: parent === null ? null : `Inside ${parent.title}`, placeholder: 'Title', actionTitle: 'Create',
      autocapitalization: 'words', handler: (title) => {
        const id = store.createPage({ in: projectID, parentID, title, undoManager: presenter.undoManager });
        if (parentID !== null) {
          PageTreeExpansion.setExpanded(true, { pageID: parentID, in: projectID, store });
        }
        void presenter.navigationController?.pushViewController(new PageViewController({ pageID: id, startsEditing: true }), true);
      } });
    void presenter.present(alert, true);
  }

  static presentMoveSheet(pageID: UUID, options: { from: UIViewController }) {
    SheetPresentation.present(new MovePageViewController(pageID), { from: options.from, compactDetents: ['medium', 'large'] });
  }

  /** Rename through an alert with a text field (§0 defers the title menu's inline rename). */
  static presentRenameAlert(pageID: UUID, options: { from: UIViewController; store: Store }) {
    const { from: presenter, store } = options;
    const page = store.page(pageID);
    if (!page) return;
    const alert = TextInputAlert.make({ title: 'Rename Page', placeholder: 'Title', text: page.title, actionTitle: 'Save',
      autocapitalization: 'words', handler: (title) => {
        store.renamePage(pageID, { to: title, undoManager: presenter.undoManager });
      } });
    void presenter.present(alert, true);
  }

  /** "Personas moved to position 1 of 2" after a move (§6 row 30). */
  static announcePosition(pageID: UUID, options: { store: Store }) {
    const { store } = options;
    const page = store.page(pageID);
    if (!page) return;
    const siblings = store.childPages(page.parentId, { inProject: page.projectId });
    const index = siblings.findIndex((sibling) => sibling.id === pageID);
    if (index === -1) return;
    UIAccessibility.post('announcement', `${page.title} moved to position ${index + 1} of ${siblings.length}`);
  }

  /** VoiceOver twins of the tree's drags (§4.13): Move Up, Move Down, Move…, New Child Page. */
  static accessibilityActions(page: Page, options: {
    store: Store; undoManager: UndoManager | null; move: () => void; newChild: () => void;
  }): UIAccessibilityCustomAction[] {
    const { store, undoManager, move, newChild } = options;
    return [
      new UIAccessibilityCustomAction('Move Up', () => {
        store.movePage(page.id, { bySiblings: -1, undoManager });
        PageMenu.announcePosition(page.id, { store });
        return true;
      }),
      new UIAccessibilityCustomAction('Move Down', () => {
        store.movePage(page.id, { bySiblings: 1, undoManager });
        PageMenu.announcePosition(page.id, { store });
        return true;
      }),
      new UIAccessibilityCustomAction('Move…', () => {
        move();
        return true;
      }),
      new UIAccessibilityCustomAction('New Child Page', () => {
        newChild();
        return true;
      }),
    ];
  }
}

export declare namespace PageMenu {
  /** `PageMenu.Handlers` */
  interface Handlers {
    open?: (() => void) | null;
    rename?: (() => void) | null;
    newChild: () => void;
    move: () => void;
    delete: () => void;
  }
}
