import UIKit

/// The Backlog and Board filter menu (§4.8): **Type ▸** toggles that keep the menu open,
/// **Assignee ▸** Anyone / Unassigned / each person, and **Clear Filters**. Built when opened,
/// so it always shows the current filter and People list.
@MainActor
enum IssueFilterMenu {
    static func make(store: Store, current: @escaping () -> IssueFilter, onChange: @escaping (IssueFilter) -> Void) -> UIMenu {
        let deferred = UIDeferredMenuElement.uncached { completion in
            let filter = current()
            let typeActions = IssueType.allCases.map { type in
                UIAction(title: type.title, image: UIImage(systemName: type.symbolName), attributes: .keepsMenuPresented,
                         state: filter.types.contains(type) ? .on : .off) { action in
                    var updated = current()
                    if updated.types.contains(type) {
                        updated.types.remove(type)
                    } else {
                        updated.types.insert(type)
                    }
                    action.state = updated.types.contains(type) ? .on : .off
                    onChange(updated)
                }
            }
            let selectedPerson: UUID?
            switch filter.assignee {
            case .person(let id): selectedPerson = id
            default: selectedPerson = nil
            }
            var assigneeActions = [
                UIAction(title: "Anyone", state: filter.assignee == .anyone ? .on : .off) { _ in
                    var updated = current()
                    updated.assignee = .anyone
                    onChange(updated)
                },
                UIAction(title: "Unassigned", state: filter.assignee == .unassigned ? .on : .off) { _ in
                    var updated = current()
                    updated.assignee = .unassigned
                    onChange(updated)
                },
            ]
            assigneeActions += store.people.map { person in
                UIAction(title: person.name, state: selectedPerson == person.id ? .on : .off) { _ in
                    var updated = current()
                    updated.assignee = .person(person.id)
                    onChange(updated)
                }
            }
            let clear = UIAction(title: "Clear Filters", image: UIImage(systemName: "xmark.circle"),
                                 attributes: filter.isActive ? [] : .disabled) { _ in
                onChange(IssueFilter())
            }
            completion([
                UIMenu(title: "Type", image: UIImage(systemName: "square.on.circle"), children: typeActions),
                UIMenu(title: "Assignee", image: UIImage(systemName: "person.crop.circle"), options: .singleSelection, children: assigneeActions),
                UIMenu(options: .displayInline, children: [clear]),
            ])
        }
        return UIMenu(children: [deferred])
    }

    /// `line.3.horizontal.decrease.circle`, `.fill` when a filter is on; accessibility "Filter", value On / Off.
    static func makeButton(store: Store, current: @escaping () -> IssueFilter, onChange: @escaping (IssueFilter) -> Void) -> UIBarButtonItem {
        let button = UIBarButtonItem(image: UIImage(systemName: "line.3.horizontal.decrease.circle"),
                                     menu: make(store: store, current: current, onChange: onChange))
        button.accessibilityLabel = "Filter"
        update(button, filter: current())
        return button
    }

    static func update(_ button: UIBarButtonItem, filter: IssueFilter) {
        button.image = UIImage(systemName: filter.isActive ? "line.3.horizontal.decrease.circle.fill" : "line.3.horizontal.decrease.circle")
        button.accessibilityValue = filter.isActive ? "On" : "Off"
    }
}
