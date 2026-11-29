import {
  NotificationCenter, UIAccessibility, UIAction, UIAlertAction, UIAlertController, UIBarButtonItem, UIColor, UIDeferredMenuElement,
  UIKeyCommand, UIMenu, UIViewController, define,
  type NSNotification,
} from 'uikit-lit';
import type { UUID } from '../../Model/StoreDocument.js';
import { Store } from '../../Store/Store.js';
import { KeyCommands } from '../../Shared/KeyCommands.js';
import { PageMenu } from '../../Shared/PageMenu.js';
import { SheetPresentation } from '../../Shared/SheetPresentation.js';
import { PagesViewController } from '../Pages/PagesViewController.js';
import { PageEditorViewController } from './PageEditorViewController.js';
import { PageReaderViewController } from './PageReaderViewController.js';

/**
 * Read a page, and edit it in place (§4.14, D13). A container that swaps between a reader and
 * an editor child with a 0.2 s cross-dissolve (instant with Reduce Motion). `editButtonItem`
 * toggles Edit ⇄ Done; Cancel asks before discarding. The back button and swipe-back are off
 * while editing.
 *
 * §0 defers the title menu and inline rename (Rename… is an alert in the ⋯ menu), the iPad
 * `.editor` style with centre undo, the formatting bar and Find in Page.
 */
export class PageViewController extends UIViewController {
  readonly pageID: UUID;
  private readonly store = Store.shared;
  private readonly reader: PageReaderViewController;
  private editor: PageEditorViewController | null = null;
  private startsEditing: boolean;
  private moreButton!: UIBarButtonItem;
  private pagesButton: UIBarButtonItem | null = null;
  #cancelButton: UIBarButtonItem | null = null;
  private get cancelButton(): UIBarButtonItem {
    return (this.#cancelButton ??= new UIBarButtonItem({ systemItem: 'cancel', primaryAction: new UIAction({ handler: () => {
      this.cancelEditing();
    } }) }));
  }

  constructor(options: { pageID: UUID; startsEditing?: boolean }) {
    super();
    this.pageID = options.pageID;
    this.startsEditing = options.startsEditing ?? false;
    this.reader = new PageReaderViewController(options.pageID);
  }

  /**
   * The screen takes first responder when it appears, so its key commands and the root's
   * ⌘Z / shake to undo (§4.1.7) have a responder chain to travel.
   */
  override get canBecomeFirstResponder(): boolean { return true; }

  override viewDidLoad() {
    super.viewDidLoad();
    this.title = this.store.page(this.pageID)?.title ?? '';
    this.navigationItem.largeTitleDisplayMode = 'never';
    this.view.backgroundColor = UIColor.systemBackground;
    this.reader.startEditing = () => { this.setEditing(true, true); };
    this.embed(this.reader);
    this.configureNavigationItem();
    NotificationCenter.default.addObserver(this, { selector: this.storeDidChange, name: Store.didChangeNotification, object: this.store });
  }

  override viewDidAppear(animated: boolean) {
    super.viewDidAppear(animated);
    if (this.startsEditing) {
      // The New Page flow opens straight into edit mode with the cursor in the body.
      this.startsEditing = false;
      this.setEditing(true, false);
    } else if (!this.isEditing) {
      // `lastViewedAt` is set when the page appears in read mode (§4.14.2); it drives Recent.
      this.store.markPageViewed(this.pageID);
      this.becomeFirstResponder();
    }
  }

  // MARK: - Setup

  private embed(child: UIViewController) {
    this.addChild(child);
    child.view.frame = this.view.bounds;
    child.view.autoresizingMask = ['flexibleWidth', 'flexibleHeight'];
    this.view.addSubview(child.view);
    child.didMove(this);
  }

  private configureNavigationItem() {
    this.moreButton = new UIBarButtonItem({ image: 'ellipsis.circle', menu: new UIMenu({ children: [
      UIDeferredMenuElement.uncached((completion) => {
        const page = this.store.page(this.pageID);
        if (!page) return completion([]);
        completion(PageMenu.make(page, { store: this.store, undoManager: this.undoManager, handlers: {
          open: null,
          rename: () => { PageMenu.presentRenameAlert(this.pageID, { from: this, store: this.store }); },
          newChild: () => { PageMenu.presentNewPageAlert({ in: page.projectId, parentID: this.pageID, from: this, store: this.store }); },
          move: () => { PageMenu.presentMoveSheet(this.pageID, { from: this }); },
          delete: () => {
            PageMenu.confirmDelete(this.pageID, { from: this, sourceItem: this.moreButton, store: this.store });
          },
        } }).children);
      }),
    ] }) });
    this.moreButton.accessibilityLabel = 'More';
    // iPad: a Pages button after the back button opens the tree as a popover (§4.14.1).
    if (this.traitCollection.userInterfaceIdiom === 'pad') {
      const pages = new UIBarButtonItem({ image: 'list.bullet.indent', primaryAction: new UIAction({ handler: () => {
        this.presentPagesPopover();
      } }) });
      pages.accessibilityLabel = 'Pages';
      this.pagesButton = pages;
    }
    this.updateNavigationItems();
  }

  private updateNavigationItems() {
    if (this.isEditing) {
      this.navigationItem.leftBarButtonItems = [this.cancelButton];
      this.navigationItem.hidesBackButton = true;
      this.navigationItem.rightBarButtonItems = [this.editButtonItem];
    } else {
      this.navigationItem.leftBarButtonItems = this.pagesButton ? [this.pagesButton] : [];
      this.navigationItem.leftItemsSupplementBackButton = true;
      this.navigationItem.hidesBackButton = false;
      // Visual order left to right: More, Edit.
      this.navigationItem.rightBarButtonItems = [this.editButtonItem, this.moreButton];
    }
  }

  // MARK: - Editing

  override setEditing(editing: boolean, animated: boolean) {
    if (editing === this.isEditing) return;
    if (!editing && this.editor) {
      // Done saves the body as one "Edit Page" step.
      this.store.updatePageBody(this.pageID, { to: this.editor.text, undoManager: this.undoManager });
    }
    super.setEditing(editing, animated);
    if (editing) {
      const editor = new PageEditorViewController(this.store.page(this.pageID)?.bodyMarkdown ?? '');
      this.editor = editor;
      this.swap(this.reader, { to: editor, animated }, () => { editor.beginEditing(); });
    } else if (this.editor) {
      const editor = this.editor;
      this.reader.renderPage();
      this.swap(editor, { to: this.reader, animated }, () => { this.becomeFirstResponder(); });
      this.editor = null;
    }
    const navigationController = this.navigationController;
    if (navigationController) navigationController.interactivePopGestureRecognizer.isEnabled = !editing;
    this.updateNavigationItems();
  }

  /**
   * Cancel: if dirty, an action sheet offers Discard Changes / Keep Editing; otherwise it
   * simply returns to read mode.
   */
  private cancelEditing() {
    const editor = this.editor;
    if (!editor) return;
    if (!editor.isDirty) {
      this.discardEdits();
      return;
    }
    const sheet = new UIAlertController({ title: null, message: null, preferredStyle: 'actionSheet' });
    sheet.addAction(new UIAlertAction({ title: 'Discard Changes', style: 'destructive', handler: () => { this.discardEdits(); } }));
    sheet.addAction(new UIAlertAction({ title: 'Keep Editing', style: 'cancel' }));
    sheet.popoverPresentationController.sourceItem = this.cancelButton;
    void this.present(sheet, true);
  }

  /** Back to read mode without saving. */
  private discardEdits() {
    const editor = this.editor;
    if (!editor) return;
    this.editor = null;
    super.setEditing(false, true);
    this.swap(editor, { to: this.reader, animated: true }, () => { this.becomeFirstResponder(); });
    const navigationController = this.navigationController;
    if (navigationController) navigationController.interactivePopGestureRecognizer.isEnabled = true;
    this.updateNavigationItems();
  }

  /** `transition(from:to:)` with a 0.2 s cross-dissolve, instant with Reduce Motion. */
  private swap(old: UIViewController, options: { to: UIViewController; animated: boolean }, completion: () => void) {
    const { to, animated } = options;
    old.willMove(null);
    this.addChild(to);
    to.view.frame = this.view.bounds;
    to.view.autoresizingMask = ['flexibleWidth', 'flexibleHeight'];
    const animate = animated && !UIAccessibility.isReduceMotionEnabled;
    void this.transition(old, to, animate ? 0.2 : 0, ['transitionCrossDissolve'], undefined, () => {
      old.removeFromParent();
      to.didMove(this);
      completion();
    });
  }

  // MARK: - Actions

  private presentPagesPopover() {
    const page = this.store.page(this.pageID);
    if (!page) return;
    const tree = new PagesViewController({ projectID: page.projectId, highlightedPageID: this.pageID, onSelect: (selectedID) => {
      void this.dismiss(true);
      if (selectedID !== this.pageID) {
        void this.navigationController?.pushViewController(new PageViewController({ pageID: selectedID }), true);
      }
    } });
    SheetPresentation.presentPicker(tree, { from: this, sourceItem: this.pagesButton });
  }

  /** If the page is deleted (from its own menu or elsewhere), the screen pops itself (§3.6). */
  private storeDidChange(_notification: NSNotification) {
    const page = this.store.page(this.pageID);
    if (!page) {
      const navigationController = this.navigationController;
      if (!navigationController || !navigationController.viewControllers.includes(this)) return;
      if (navigationController.topViewController === this) {
        void navigationController.popViewController(true);
      } else {
        navigationController.viewControllers = navigationController.viewControllers.filter((viewController) => viewController !== this);
      }
      return;
    }
    this.title = page.title;
    if (!this.isEditing) this.reader.renderPage();
  }

  // MARK: - Keyboard

  override get keyCommands(): UIKeyCommand[] {
    if (this.isEditing) {
      return [
        new UIKeyCommand({ title: 'Done', action: () => this.doneCommand(), input: '\r', modifierFlags: ['command'] }),
        KeyCommands.escape({ title: 'Cancel', action: () => this.cancelCommand() }),
      ];
    }
    return [
      new UIKeyCommand({ title: 'Edit', action: () => this.editCommand(), input: 'e', modifierFlags: ['command'] }),
      new UIKeyCommand({ title: 'New Child Page', action: () => this.newChildCommand(), input: 'n', modifierFlags: ['shift', 'command'] }),
      new UIKeyCommand({ title: 'Delete Page', action: () => this.deleteCommand(), input: '\u{8}', modifierFlags: ['command'] }),
    ];
  }

  private deleteCommand() {
    PageMenu.confirmDelete(this.pageID, { from: this, sourceItem: this.moreButton, store: this.store });
  }

  private doneCommand() { this.setEditing(false, true); }
  private cancelCommand() { this.cancelEditing(); }
  private editCommand() { this.setEditing(true, true); }
  private newChildCommand() {
    const page = this.store.page(this.pageID);
    if (!page) return;
    PageMenu.presentNewPageAlert({ in: page.projectId, parentID: this.pageID, from: this, store: this.store });
  }
}
define('projects-page-view-controller', PageViewController);
