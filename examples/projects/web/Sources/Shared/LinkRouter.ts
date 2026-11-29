import {
  CGPointZero, UIAction, UIMenu, UITextItemMenuConfiguration,
  type UINavigationController, type UITextItem, type UIViewController,
} from 'uikit-lit';
import type { Store } from '../Store/Store.js';
import { MarkdownRenderer } from './MarkdownRenderer.js';
import { IssueDetailViewController } from '../Screens/IssueDetail/IssueDetailViewController.js';
import { IssuePreviewViewController } from '../Screens/IssuePreview/IssuePreviewViewController.js';
import { PageViewController } from '../Screens/Page/PageViewController.js';

/**
 * Internal links (§3.5): `projects://issue/MOB-4` and `projects://page/<uuid>`. A link pushes its
 * destination onto the current stack, even across projects; other URLs keep the system action.
 */
export abstract class LinkRouter {
  /**
   * The screen an internal link opens, or `null` for other URLs and missing items.
   * The kit's links are strings, so the web's `URL` reads the scheme, host and last path component.
   */
  static destination(url: string, options: { store: Store }): UIViewController | null {
    const { store } = options;
    const components = URL.parse(url);
    if (!components || components.protocol !== `${MarkdownRenderer.issueLinkScheme}:`) return null;
    const lastPathComponent = components.pathname.split('/').at(-1) ?? '';
    switch (components.host) {
      case 'issue': {
        const issue = store.issueWithKey(lastPathComponent);
        return issue ? new IssueDetailViewController(issue.id) : null;
      }
      case 'page': {
        const page = store.page(lastPathComponent);
        return page ? new PageViewController({ pageID: page.id }) : null;
      }
      default:
        return null;
    }
  }

  /** `textView(_:primaryActionFor:defaultAction:)`: internal links push, others open in Safari. */
  static primaryAction(textItem: UITextItem, options: { defaultAction: UIAction; store: Store;
    navigationController: UINavigationController | null }): UIAction | null {
    const { defaultAction, store, navigationController } = options;
    const destination = textItem.content.kind === 'link' ? LinkRouter.destination(textItem.content.url, { store }) : null;
    if (!destination) return defaultAction;
    return new UIAction({ handler: () => {
      navigationController?.pushViewController(destination, true);
    } });
  }

  /**
   * `textView(_:menuConfigurationFor:defaultMenu:)`: an issue link previews the issue and offers
   * **Open**; a page link offers **Open**. URLs keep the system menu.
   */
  static menuConfiguration(textItem: UITextItem, options: { defaultMenu: UIMenu; store: Store;
    navigationController: UINavigationController | null }): UITextItemMenuConfiguration | null {
    const { defaultMenu, store, navigationController } = options;
    const destination = textItem.content.kind === 'link' ? LinkRouter.destination(textItem.content.url, { store }) : null;
    if (!destination) {
      return new UITextItemMenuConfiguration({ menu: defaultMenu });
    }
    const open = new UIAction({ title: 'Open', image: 'arrow.right.circle', handler: () => {
      navigationController?.pushViewController(destination, true);
    } });
    let preview: UITextItemMenuConfiguration['preview'] = 'default';
    if (destination instanceof IssueDetailViewController) {
      const detail = destination;
      const previewController = new IssuePreviewViewController(detail.issueID);
      previewController.loadViewIfNeeded();
      previewController.view.frame = { origin: CGPointZero, size: previewController.preferredContentSize };
      preview = { view: previewController.view };
    }
    return new UITextItemMenuConfiguration({ preview, menu: new UIMenu({ children: [open] }) });
  }
}
