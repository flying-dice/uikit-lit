import UIKit

/// Issue swipe actions shared by every IssueRow list (§4.1.3).
@MainActor
enum IssueSwipeActions {
    /// Advances status: To Do → **Start**, In Progress → **Done**, Done → **Reopen**. Full swipe performs it.
    static func leading(for issue: Issue, undoManager: UndoManager?, store: Store) -> UISwipeActionsConfiguration {
        let next: IssueStatus
        let action: UIContextualAction
        switch issue.status {
        case .todo:
            next = .inProgress
            action = UIContextualAction(style: .normal, title: "Start") { _, _, completion in
                store.setStatus(next, forIssue: issue.id, undoManager: undoManager)
                IssueMenu.announceMove(of: issue, to: next, store: store)
                completion(true)
            }
            action.image = UIImage(systemName: "play.fill")
            action.backgroundColor = .systemBlue
        case .inProgress:
            next = .done
            action = UIContextualAction(style: .normal, title: "Done") { _, _, completion in
                store.setStatus(next, forIssue: issue.id, undoManager: undoManager)
                IssueMenu.announceMove(of: issue, to: next, store: store)
                completion(true)
            }
            action.image = UIImage(systemName: "checkmark")
            action.backgroundColor = .systemGreen
        case .done:
            next = .todo
            action = UIContextualAction(style: .normal, title: "Reopen") { _, _, completion in
                store.setStatus(next, forIssue: issue.id, undoManager: undoManager)
                IssueMenu.announceMove(of: issue, to: next, store: store)
                completion(true)
            }
            action.image = UIImage(systemName: "arrow.uturn.backward")
            action.backgroundColor = .systemGray
        }
        let configuration = UISwipeActionsConfiguration(actions: [action])
        configuration.performsFirstActionWithFullSwipe = true
        return configuration
    }

    /// **Delete** (destructive, full swipe deletes, undoable) and, in the Backlog only, **Top**.
    static func trailing(for issue: Issue, undoManager: UndoManager?, store: Store, includesTop: Bool = false) -> UISwipeActionsConfiguration {
        let delete = UIContextualAction(style: .destructive, title: "Delete") { _, _, completion in
            store.deleteIssue(issue.id, undoManager: undoManager)
            completion(true)
        }
        delete.image = UIImage(systemName: "trash")
        var actions = [delete]
        if includesTop {
            let top = UIContextualAction(style: .normal, title: "Top") { _, _, completion in
                store.moveIssueToTop(issue.id, undoManager: undoManager)
                completion(true)
            }
            top.image = UIImage(systemName: "arrow.up.to.line")
            top.backgroundColor = .systemIndigo
            actions.append(top)
        }
        let configuration = UISwipeActionsConfiguration(actions: actions)
        configuration.performsFirstActionWithFullSwipe = true
        return configuration
    }
}
