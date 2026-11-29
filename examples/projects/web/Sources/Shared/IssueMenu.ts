import {
  UIAccessibility, UIAccessibilityCustomAction, UIAction, UIDeferredMenuElement, UIMenu, UIPasteboard,
  type UIMenuElement, type UndoManager,
} from 'uikit-lit';
import type { Issue } from '../Model/Issue.js';
import { IssueStatus } from '../Model/IssueStatus.js';
import { IssuePriority } from '../Model/IssuePriority.js';
import { IssueType } from '../Model/IssueType.js';
import type { UUID } from '../Model/StoreDocument.js';
import type { Store } from '../Store/Store.js';

/**
 * The one issue menu builder (§4.1.3), used by row and card context menus; Issue Detail uses
 * pieces of it for its pop-ups and `ellipsis.circle` menu. Every change is one undoable command.
 *
 * §0 replaces **Share…** with **Copy as Markdown** and defers **Open in New Window**.
 */
export abstract class IssueMenu {
  /** The full menu. `includesMove` adds Move to Top / Bottom (Backlog and Board only). */
  static make(issue: Issue, options: { store: Store; undoManager: UndoManager | null; includesMove: boolean; handlers: IssueMenu.Handlers }): UIMenu {
    const { store, undoManager, includesMove, handlers } = options;
    const sections: UIMenuElement[] = [];
    const open = handlers.open;
    if (open) {
      sections.push(new UIAction({ title: 'Open', image: 'arrow.right.circle', handler: () => open() }));
    }
    sections.push(new UIMenu({ options: ['displayInline'], children: [
      IssueMenu.statusMenu(issue, { store, undoManager, onChange: handlers.statusChanged ?? null }),
      IssueMenu.priorityMenu(issue, { store, undoManager }),
      IssueMenu.assigneeMenu(issue, { store, undoManager, managePeople: handlers.managePeople }),
    ] }));
    if (includesMove) {
      sections.push(new UIMenu({ options: ['displayInline'], children: [
        new UIAction({ title: 'Move to Top', image: 'arrow.up.to.line', handler: () => {
          store.moveIssueToTop(issue.id, { undoManager });
        } }),
        new UIAction({ title: 'Move to Bottom', image: 'arrow.down.to.line', handler: () => {
          store.moveIssueToBottom(issue.id, { undoManager });
        } }),
      ] }));
    }
    sections.push(new UIMenu({ options: ['displayInline'], children: [
      new UIAction({ title: 'Edit…', image: 'pencil', handler: () => handlers.edit() }),
      ...IssueMenu.copyActions(issue, { store }),
    ] }));
    sections.push(new UIMenu({ options: ['displayInline'], children: [
      IssueMenu.deleteAction(issue, { store, undoManager, handler: handlers.delete ?? null }),
    ] }));
    return new UIMenu({ children: sections });
  }

  static copyActions(issue: Issue, options: { store: Store }): UIAction[] {
    const { store } = options;
    return [
      new UIAction({ title: 'Copy Issue ID', image: 'doc.on.doc', handler: () => {
        UIPasteboard.general.string = store.key(issue);
      } }),
      new UIAction({ title: 'Copy as Markdown', image: 'doc.plaintext', handler: () => {
        UIPasteboard.general.string = IssueMenu.markdown(issue, { store });
      } }),
    ];
  }

  static deleteAction(issue: Issue, options: { store: Store; undoManager: UndoManager | null; handler: (() => void) | null }): UIAction {
    const { store, undoManager, handler } = options;
    return new UIAction({ title: 'Delete Issue', image: 'trash', attributes: ['destructive'], handler: () => {
      if (handler) {
        handler();
      } else {
        store.deleteIssue(issue.id, { undoManager });
        UIAccessibility.post('announcement', 'Issue deleted. Shake or press Command-Z to undo.');
      }
    } });
  }

  /** `○ To Do  ◐ In Progress  ✓ Done`, single selection, keeping rank (D8). */
  static statusMenu(issue: Issue, options: { store: Store; undoManager: UndoManager | null; inline?: boolean; onChange?: ((status: IssueStatus) => void) | null }): UIMenu {
    const { store, undoManager } = options;
    const onChange = options.onChange ?? null;
    const actions = IssueStatus.allCases.map((status) => new UIAction({
      title: status.title, image: status.symbolName, state: issue.status === status ? 'on' : 'off', handler: () => {
        if (store.issue(issue.id)?.status === status) return;
        store.setStatus(status, { forIssue: issue.id, undoManager });
        if (onChange) {
          onChange(status);
        } else {
          IssueMenu.announceMove(issue, { to: status, store });
        }
      },
    }));
    return new UIMenu({ title: 'Status', image: issue.status.symbolName,
      options: options.inline ? ['singleSelection', 'displayInline'] : ['singleSelection'], children: actions });
  }

  static priorityMenu(issue: Issue, options: { store: Store; undoManager: UndoManager | null }): UIMenu {
    const { store, undoManager } = options;
    const actions = IssuePriority.allCases.map((priority) => new UIAction({
      title: priority.title, image: priority.symbolName, state: issue.priority === priority ? 'on' : 'off', handler: () => {
        store.setPriority(priority, { forIssue: issue.id, undoManager });
      },
    }));
    return new UIMenu({ title: 'Priority', image: issue.priority.symbolName ?? 'minus', options: ['singleSelection'], children: actions });
  }

  static typeMenu(issue: Issue, options: { store: Store; undoManager: UndoManager | null }): UIMenu {
    const { store, undoManager } = options;
    const actions = IssueType.allCases.map((type) => new UIAction({
      title: type.title, image: type.symbolName, state: issue.type === type ? 'on' : 'off', handler: () => {
        store.setType(type, { forIssue: issue.id, undoManager });
      },
    }));
    return new UIMenu({ title: 'Type', options: ['singleSelection'], children: actions });
  }

  /**
   * Unassigned · people · ─ · Manage People…, built when opened (`UIDeferredMenuElement.uncached`),
   * so it always reflects the current People list.
   */
  static assigneeMenu(issue: Issue, options: { store: Store; undoManager: UndoManager | null; managePeople: () => void }): UIMenu {
    const { store, undoManager, managePeople } = options;
    const deferred = UIDeferredMenuElement.uncached((completion) => {
      const current = store.issue(issue.id)?.assigneeId ?? null;
      const actions = IssueMenu.assigneeActions(current, { onSelect: (personID) => {
        store.setAssignee(personID, { forIssue: issue.id, undoManager });
      }, store });
      const choices = new UIMenu({ options: ['displayInline', 'singleSelection'], children: actions });
      const manage = new UIAction({ title: 'Manage People…', image: 'person.2', handler: () => managePeople() });
      completion([choices, new UIMenu({ options: ['displayInline'], children: [manage] })]);
    });
    return new UIMenu({ title: 'Assignee', image: 'person.crop.circle', children: [deferred] });
  }

  /** Unassigned + each person, single selection (pop-up menus and the editor). */
  static assigneeActions(selected: UUID | null, options: { onSelect: (personID: UUID | null) => void; store: Store }): UIAction[] {
    const { onSelect, store } = options;
    const unassigned = new UIAction({ title: 'Unassigned', state: selected === null ? 'on' : 'off', handler: () => onSelect(null) });
    return [unassigned, ...store.people.map((person) => new UIAction({
      title: person.name, state: selected === person.id ? 'on' : 'off', handler: () => onSelect(person.id),
    }))];
  }

  /**
   * VoiceOver custom actions that mirror the menu (§4.1.2): Start / Mark Done / Reopen,
   * Move to Top and Move to Bottom (Backlog), Edit, Delete.
   */
  static accessibilityActions(issue: Issue, options: { store: Store; undoManager: UndoManager | null; includesMove: boolean; edit: () => void }): UIAccessibilityCustomAction[] {
    const { store, undoManager, includesMove, edit } = options;
    let next: [string, IssueStatus];
    switch (issue.status) {
      case IssueStatus.todo: next = ['Start', IssueStatus.inProgress]; break;
      case IssueStatus.inProgress: next = ['Mark Done', IssueStatus.done]; break;
      default: next = ['Reopen', IssueStatus.todo];
    }
    const actions = [
      new UIAccessibilityCustomAction(next[0], () => {
        store.setStatus(next[1], { forIssue: issue.id, undoManager });
        IssueMenu.announceMove(issue, { to: next[1], store });
        return true;
      }),
    ];
    if (includesMove) {
      actions.push(new UIAccessibilityCustomAction('Move to Top', () => {
        IssueMenu.moveToTop(issue.id, { store, undoManager });
        return true;
      }));
      actions.push(new UIAccessibilityCustomAction('Move to Bottom', () => {
        IssueMenu.moveToBottom(issue.id, { store, undoManager });
        return true;
      }));
    }
    actions.push(new UIAccessibilityCustomAction('Edit', () => {
      edit();
      return true;
    }));
    actions.push(new UIAccessibilityCustomAction('Delete', () => {
      store.deleteIssue(issue.id, { undoManager });
      return true;
    }));
    return actions;
  }

  /** Move to Top / Bottom with the announcement "MOB-4 moved to top" (§6 row 30). */
  static moveToTop(issueID: UUID, options: { store: Store; undoManager: UndoManager | null }) {
    const { store, undoManager } = options;
    store.moveIssueToTop(issueID, { undoManager });
    const issue = store.issue(issueID);
    if (issue) UIAccessibility.post('announcement', `${store.key(issue)} moved to top`);
  }

  static moveToBottom(issueID: UUID, options: { store: Store; undoManager: UndoManager | null }) {
    const { store, undoManager } = options;
    store.moveIssueToBottom(issueID, { undoManager });
    const issue = store.issue(issueID);
    if (issue) UIAccessibility.post('announcement', `${store.key(issue)} moved to bottom`);
  }

  /** "MOB-4 moved to Done" (§4.1.3). */
  static announceMove(issue: Issue, options: { to: IssueStatus; store: Store }) {
    UIAccessibility.post('announcement', `${options.store.key(issue)} moved to ${options.to.title}`);
  }

  /** `# MOB-4 Title` plus the description (§0: Copy as Markdown replaces Share). */
  static markdown(issue: Issue, options: { store: Store }): string {
    const heading = `# ${options.store.key(issue)} ${issue.title}`;
    return issue.descriptionMarkdown.length === 0 ? heading : heading + '\n\n' + issue.descriptionMarkdown;
  }
}

export declare namespace IssueMenu {
  /** `IssueMenu.Handlers` */
  interface Handlers {
    /** Context menus only. */
    open?: (() => void) | null;
    edit: () => void;
    managePeople: () => void;
    /** Replaces the immediate delete (Issue Detail confirms first). */
    delete?: (() => void) | null;
    /**
     * Called after a status change instead of the default announcement (the board pages to
     * the card and announces its position).
     */
    statusChanged?: ((status: IssueStatus) => void) | null;
  }
}
