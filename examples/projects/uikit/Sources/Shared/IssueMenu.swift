import UIKit

/// The one issue menu builder (§4.1.3), used by row and card context menus; Issue Detail uses
/// pieces of it for its pop-ups and `ellipsis.circle` menu. Every change is one undoable command.
///
/// §0 replaces **Share…** with **Copy as Markdown** and defers **Open in New Window**.
@MainActor
enum IssueMenu {
    struct Handlers {
        /// Context menus only.
        var open: (() -> Void)?
        var edit: () -> Void
        var managePeople: () -> Void
        /// Replaces the immediate delete (Issue Detail confirms first).
        var delete: (() -> Void)?
        /// Called after a status change instead of the default announcement (the board pages to
        /// the card and announces its position).
        var statusChanged: ((IssueStatus) -> Void)?
    }

    /// The full menu. `includesMove` adds Move to Top / Bottom (Backlog and Board only).
    static func make(for issue: Issue, store: Store, undoManager: UndoManager?, includesMove: Bool,
                     handlers: Handlers) -> UIMenu {
        var sections: [UIMenuElement] = []
        if let open = handlers.open {
            sections.append(UIAction(title: "Open", image: UIImage(systemName: "arrow.right.circle")) { _ in open() })
        }
        sections.append(UIMenu(options: .displayInline, children: [
            statusMenu(for: issue, store: store, undoManager: undoManager, onChange: handlers.statusChanged),
            priorityMenu(for: issue, store: store, undoManager: undoManager),
            assigneeMenu(for: issue, store: store, undoManager: undoManager, managePeople: handlers.managePeople),
        ]))
        if includesMove {
            sections.append(UIMenu(options: .displayInline, children: [
                UIAction(title: "Move to Top", image: UIImage(systemName: "arrow.up.to.line")) { _ in
                    store.moveIssueToTop(issue.id, undoManager: undoManager)
                },
                UIAction(title: "Move to Bottom", image: UIImage(systemName: "arrow.down.to.line")) { _ in
                    store.moveIssueToBottom(issue.id, undoManager: undoManager)
                },
            ]))
        }
        sections.append(UIMenu(options: .displayInline, children: [
            UIAction(title: "Edit…", image: UIImage(systemName: "pencil")) { _ in handlers.edit() },
        ] + copyActions(for: issue, store: store)))
        sections.append(UIMenu(options: .displayInline, children: [
            deleteAction(for: issue, store: store, undoManager: undoManager, handler: handlers.delete),
        ]))
        return UIMenu(children: sections)
    }

    static func copyActions(for issue: Issue, store: Store) -> [UIAction] {
        [
            UIAction(title: "Copy Issue ID", image: UIImage(systemName: "doc.on.doc")) { _ in
                UIPasteboard.general.string = store.key(for: issue)
            },
            UIAction(title: "Copy as Markdown", image: UIImage(systemName: "doc.plaintext")) { _ in
                UIPasteboard.general.string = markdown(for: issue, store: store)
            },
        ]
    }

    static func deleteAction(for issue: Issue, store: Store, undoManager: UndoManager?, handler: (() -> Void)?) -> UIAction {
        UIAction(title: "Delete Issue", image: UIImage(systemName: "trash"), attributes: .destructive) { _ in
            if let handler {
                handler()
            } else {
                store.deleteIssue(issue.id, undoManager: undoManager)
                UIAccessibility.post(notification: .announcement, argument: "Issue deleted. Shake or press Command-Z to undo.")
            }
        }
    }

    /// `○ To Do  ◐ In Progress  ✓ Done`, single selection, keeping rank (D8).
    static func statusMenu(for issue: Issue, store: Store, undoManager: UndoManager?, inline: Bool = false,
                           onChange: ((IssueStatus) -> Void)? = nil) -> UIMenu {
        let actions = IssueStatus.allCases.map { status in
            UIAction(title: status.title, image: UIImage(systemName: status.symbolName),
                     state: issue.status == status ? .on : .off) { _ in
                guard store.issue(issue.id)?.status != status else { return }
                store.setStatus(status, forIssue: issue.id, undoManager: undoManager)
                if let onChange {
                    onChange(status)
                } else {
                    announceMove(of: issue, to: status, store: store)
                }
            }
        }
        return UIMenu(title: "Status", image: UIImage(systemName: issue.status.symbolName),
                      options: inline ? [.singleSelection, .displayInline] : .singleSelection, children: actions)
    }

    static func priorityMenu(for issue: Issue, store: Store, undoManager: UndoManager?) -> UIMenu {
        let actions = IssuePriority.allCases.map { priority in
            UIAction(title: priority.title, image: priority.symbolName.flatMap { UIImage(systemName: $0) },
                     state: issue.priority == priority ? .on : .off) { _ in
                store.setPriority(priority, forIssue: issue.id, undoManager: undoManager)
            }
        }
        return UIMenu(title: "Priority", image: UIImage(systemName: issue.priority.symbolName ?? "minus"),
                      options: .singleSelection, children: actions)
    }

    static func typeMenu(for issue: Issue, store: Store, undoManager: UndoManager?) -> UIMenu {
        let actions = IssueType.allCases.map { type in
            UIAction(title: type.title, image: UIImage(systemName: type.symbolName), state: issue.type == type ? .on : .off) { _ in
                store.setType(type, forIssue: issue.id, undoManager: undoManager)
            }
        }
        return UIMenu(title: "Type", options: .singleSelection, children: actions)
    }

    /// Unassigned · people · ─ · Manage People…, built when opened (`UIDeferredMenuElement.uncached`),
    /// so it always reflects the current People list.
    static func assigneeMenu(for issue: Issue, store: Store, undoManager: UndoManager?, managePeople: @escaping () -> Void) -> UIMenu {
        let deferred = UIDeferredMenuElement.uncached { completion in
            let current = store.issue(issue.id)?.assigneeId
            let actions = assigneeActions(selected: current, onSelect: { personID in
                store.setAssignee(personID, forIssue: issue.id, undoManager: undoManager)
            }, store: store)
            let choices = UIMenu(options: [.displayInline, .singleSelection], children: actions)
            let manage = UIAction(title: "Manage People…", image: UIImage(systemName: "person.2")) { _ in managePeople() }
            completion([choices, UIMenu(options: .displayInline, children: [manage])])
        }
        return UIMenu(title: "Assignee", image: UIImage(systemName: "person.crop.circle"), children: [deferred])
    }

    /// Unassigned + each person, single selection (pop-up menus and the editor).
    static func assigneeActions(selected: UUID?, onSelect: @escaping (UUID?) -> Void, store: Store) -> [UIAction] {
        let unassigned = UIAction(title: "Unassigned", state: selected == nil ? .on : .off) { _ in onSelect(nil) }
        return [unassigned] + store.people.map { person in
            UIAction(title: person.name, state: selected == person.id ? .on : .off) { _ in onSelect(person.id) }
        }
    }

    /// VoiceOver custom actions that mirror the menu (§4.1.2): Start / Mark Done / Reopen,
    /// Move to Top and Move to Bottom (Backlog), Edit, Delete.
    static func accessibilityActions(for issue: Issue, store: Store, undoManager: UndoManager?, includesMove: Bool,
                                     edit: @escaping () -> Void) -> [UIAccessibilityCustomAction] {
        let next: (String, IssueStatus) = switch issue.status {
        case .todo: ("Start", .inProgress)
        case .inProgress: ("Mark Done", .done)
        case .done: ("Reopen", .todo)
        }
        var actions = [
            UIAccessibilityCustomAction(name: next.0) { _ in
                store.setStatus(next.1, forIssue: issue.id, undoManager: undoManager)
                announceMove(of: issue, to: next.1, store: store)
                return true
            },
        ]
        if includesMove {
            actions.append(UIAccessibilityCustomAction(name: "Move to Top") { _ in
                moveToTop(issue.id, store: store, undoManager: undoManager)
                return true
            })
            actions.append(UIAccessibilityCustomAction(name: "Move to Bottom") { _ in
                moveToBottom(issue.id, store: store, undoManager: undoManager)
                return true
            })
        }
        actions.append(UIAccessibilityCustomAction(name: "Edit") { _ in
            edit()
            return true
        })
        actions.append(UIAccessibilityCustomAction(name: "Delete") { _ in
            store.deleteIssue(issue.id, undoManager: undoManager)
            return true
        })
        return actions
    }

    /// Move to Top / Bottom with the announcement "MOB-4 moved to top" (§6 row 30).
    static func moveToTop(_ issueID: UUID, store: Store, undoManager: UndoManager?) {
        store.moveIssueToTop(issueID, undoManager: undoManager)
        store.issue(issueID).map { UIAccessibility.post(notification: .announcement, argument: "\(store.key(for: $0)) moved to top") }
    }

    static func moveToBottom(_ issueID: UUID, store: Store, undoManager: UndoManager?) {
        store.moveIssueToBottom(issueID, undoManager: undoManager)
        store.issue(issueID).map { UIAccessibility.post(notification: .announcement, argument: "\(store.key(for: $0)) moved to bottom") }
    }

    /// "MOB-4 moved to Done" (§4.1.3).
    static func announceMove(of issue: Issue, to status: IssueStatus, store: Store) {
        UIAccessibility.post(notification: .announcement, argument: "\(store.key(for: issue)) moved to \(status.title)")
    }

    /// `# MOB-4 Title` plus the description (§0: Copy as Markdown replaces Share).
    static func markdown(for issue: Issue, store: Store) -> String {
        let heading = "# \(store.key(for: issue)) \(issue.title)"
        return issue.descriptionMarkdown.isEmpty ? heading : heading + "\n\n" + issue.descriptionMarkdown
    }
}
