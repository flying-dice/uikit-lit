import { UIAction, UIMenu, type NSRange, type UITextView } from 'uikit-lit';
import type { Issue } from '../Model/Issue.js';
import type { UUID } from '../Model/StoreDocument.js';
import type { Store } from '../Store/Store.js';

/**
 * The edit menu's **Insert Issue Link ▸** (§4.11, §6 row 41), shared by the Issue Editor's
 * description and the Page editor. It lists recently viewed issues, then recently updated
 * ones, and inserts the key (`MOB-4`), which the markdown renderer links.
 */
export abstract class InsertIssueLinkMenu {
  static menu(textView: UITextView, options: { range: NSRange; store: Store }): UIMenu {
    const { range, store } = options;
    const recent = store.recentItems().filter((item) => item.kind === 'issue').flatMap((item) => {
      const issue = store.issue(item.id);
      return issue ? [issue] : [];
    });
    const updated = store.activeProjects.flatMap((project) => store.issues(project.id))
      .sort((a, b) => b.updatedAt.getTime() - a.updatedAt.getTime());
    const seen = new Set<UUID>();
    const issues = [...recent, ...updated].filter((issue: Issue) => {
      if (seen.has(issue.id)) return false;
      seen.add(issue.id);
      return true;
    }).slice(0, 8);
    const actions = issues.map((issue) => {
      const key = store.key(issue);
      return new UIAction({ title: key, subtitle: issue.title, handler: () => {
        InsertIssueLinkMenu.insert(key, { in: textView, range });
      } });
    });
    return new UIMenu({ title: 'Insert Issue Link', image: 'number', children: actions });
  }

  /** Replaces the range through `UITextInput`, so the text view's undo stack records it. */
  private static insert(text: string, options: { in: UITextView; range: NSRange }) {
    const { in: textView, range } = options;
    const start = textView.position(textView.beginningOfDocument, { offset: range.location });
    const end = start ? textView.position(start, { offset: range.length }) : null;
    const textRange = start && end ? textView.textRange(start, { to: end }) : null;
    if (!textRange) return;
    textView.replace(textRange, { withText: text });
    textView.delegate?.textViewDidChange?.(textView);
  }
}
