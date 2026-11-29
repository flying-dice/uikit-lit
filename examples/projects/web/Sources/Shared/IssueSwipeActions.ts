import { UIColor, UIContextualAction, UISwipeActionsConfiguration, type UndoManager } from 'uikit-lit';
import type { Issue } from '../Model/Issue.js';
import { IssueStatus } from '../Model/IssueStatus.js';
import type { Store } from '../Store/Store.js';
import { IssueMenu } from './IssueMenu.js';

/** Issue swipe actions shared by every IssueRow list (§4.1.3). */
export abstract class IssueSwipeActions {
  /** Advances status: To Do → **Start**, In Progress → **Done**, Done → **Reopen**. Full swipe performs it. */
  static leading(issue: Issue, options: { undoManager: UndoManager | null; store: Store }): UISwipeActionsConfiguration {
    const { undoManager, store } = options;
    let next: IssueStatus;
    let action: UIContextualAction;
    switch (issue.status) {
      case IssueStatus.todo:
        next = IssueStatus.inProgress;
        action = new UIContextualAction('normal', 'Start', (_action, _view, completion) => {
          store.setStatus(next, { forIssue: issue.id, undoManager });
          IssueMenu.announceMove(issue, { to: next, store });
          completion(true);
        });
        action.image = 'play.fill';
        action.backgroundColor = UIColor.systemBlue;
        break;
      case IssueStatus.inProgress:
        next = IssueStatus.done;
        action = new UIContextualAction('normal', 'Done', (_action, _view, completion) => {
          store.setStatus(next, { forIssue: issue.id, undoManager });
          IssueMenu.announceMove(issue, { to: next, store });
          completion(true);
        });
        action.image = 'checkmark';
        action.backgroundColor = UIColor.systemGreen;
        break;
      default:
        next = IssueStatus.todo;
        action = new UIContextualAction('normal', 'Reopen', (_action, _view, completion) => {
          store.setStatus(next, { forIssue: issue.id, undoManager });
          IssueMenu.announceMove(issue, { to: next, store });
          completion(true);
        });
        action.image = 'arrow.uturn.backward';
        action.backgroundColor = UIColor.systemGray;
    }
    const configuration = new UISwipeActionsConfiguration([action]);
    configuration.performsFirstActionWithFullSwipe = true;
    return configuration;
  }

  /** **Delete** (destructive, full swipe deletes, undoable) and, in the Backlog only, **Top**. */
  static trailing(issue: Issue, options: { undoManager: UndoManager | null; store: Store; includesTop?: boolean }): UISwipeActionsConfiguration {
    const { undoManager, store } = options;
    const remove = new UIContextualAction('destructive', 'Delete', (_action, _view, completion) => {
      store.deleteIssue(issue.id, { undoManager });
      completion(true);
    });
    remove.image = 'trash';
    const actions = [remove];
    if (options.includesTop) {
      const top = new UIContextualAction('normal', 'Top', (_action, _view, completion) => {
        store.moveIssueToTop(issue.id, { undoManager });
        completion(true);
      });
      top.image = 'arrow.up.to.line';
      top.backgroundColor = UIColor.systemIndigo;
      actions.push(top);
    }
    const configuration = new UISwipeActionsConfiguration(actions);
    configuration.performsFirstActionWithFullSwipe = true;
    return configuration;
  }
}
