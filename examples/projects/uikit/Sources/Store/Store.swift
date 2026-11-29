import Foundation

/// The app's single source of truth (§2.7, D19).
///
/// - One JSON document in `Application Support/Projects/store.json`, written atomically,
///   debounced by 0.5 s and flushed when the scene enters the background.
/// - Every mutation goes through `perform(_:undoManager:_:)`, which posts one
///   `didChangeNotification` carrying the changed IDs and registers the inverse on the
///   given `UndoManager` (§4.1.7). Undo restores exactly the entities the command touched.
@MainActor
final class Store {
    static let shared = Store(fileURL: Store.defaultFileURL)

    static let didChangeNotification = Notification.Name("Store.didChange")
    /// `userInfo` key for the `StoreChange` payload.
    static let changeKey = "change"

    static var defaultFileURL: URL {
        let base = FileManager.default.urls(for: .applicationSupportDirectory, in: .userDomainMask)[0]
        return base.appendingPathComponent("Projects", isDirectory: true).appendingPathComponent("store.json")
    }

    private(set) var document: StoreDocument
    let fileURL: URL?
    private var pendingSave: DispatchWorkItem?

    /// Loads the document at `fileURL`, or seeds it on first launch (§9).
    /// Pass `nil` for an in-memory store.
    init(fileURL: URL?, now: Date = AppClock.now) {
        self.fileURL = fileURL
        if let fileURL, let data = try? Data(contentsOf: fileURL), let document = try? Store.decoder.decode(StoreDocument.self, from: data) {
            self.document = document
        } else {
            self.document = SeedData.document(now: now)
            if fileURL != nil { save() }
        }
    }

    init(document: StoreDocument) {
        self.fileURL = nil
        self.document = document
    }

    // MARK: - Queries

    /// Active projects in Projects list and sidebar order (`sortIndex` ascending).
    var activeProjects: [Project] {
        document.projects.filter { !$0.isArchived }.sorted { $0.sortIndex < $1.sortIndex }
    }

    /// Archived projects, most recently archived first.
    var archivedProjects: [Project] {
        document.projects.filter(\.isArchived).sorted { ($0.archivedAt ?? .distantPast) > ($1.archivedAt ?? .distantPast) }
    }

    func project(_ id: UUID) -> Project? {
        document.projects.first { $0.id == id }
    }

    func issue(_ id: UUID) -> Issue? {
        document.issues.first { $0.id == id }
    }

    func page(_ id: UUID) -> Page? {
        document.pages.first { $0.id == id }
    }

    func person(_ id: UUID) -> Person? {
        document.people.first { $0.id == id }
    }

    func label(_ id: UUID) -> Label? {
        document.labels.first { $0.id == id }
    }

    /// Issues of a project, by `rank` ascending.
    func issues(inProject projectID: UUID) -> [Issue] {
        document.issues.filter { $0.projectId == projectID }.sorted { $0.rank < $1.rank }
    }

    func pages(inProject projectID: UUID) -> [Page] {
        document.pages.filter { $0.projectId == projectID }
    }

    /// Sibling pages under `parentID` (`nil` = top level), by `sortIndex`.
    func childPages(of parentID: UUID?, inProject projectID: UUID) -> [Page] {
        document.pages.filter { $0.projectId == projectID && $0.parentId == parentID }.sorted { $0.sortIndex < $1.sortIndex }
    }

    /// Every page below `pageID`, depth first.
    func descendantPages(of pageID: UUID) -> [Page] {
        guard let page = page(pageID) else { return [] }
        return childPages(of: pageID, inProject: page.projectId).flatMap { [$0] + descendantPages(of: $0.id) }
    }

    /// The page's ancestors, root first (the breadcrumb).
    func ancestorPages(of pageID: UUID) -> [Page] {
        var ancestors: [Page] = []
        var current = page(pageID)?.parentId.flatMap(page)
        while let ancestor = current, !ancestors.contains(where: { $0.id == ancestor.id }) {
            ancestors.insert(ancestor, at: 0)
            current = ancestor.parentId.flatMap(page)
        }
        return ancestors
    }

    /// The issue with this displayed key (`MOB-4`) in an active project, if any.
    func issue(withKey key: String) -> Issue? {
        let parts = key.uppercased().split(separator: "-")
        guard parts.count == 2, let number = Int(parts[1]),
              let project = document.projects.first(where: { $0.key == parts[0] && !$0.isArchived }) else { return nil }
        return document.issues.first { $0.projectId == project.id && $0.number == number }
    }

    /// People by name (`localizedStandardCompare`).
    var people: [Person] {
        document.people.sorted { $0.name.localizedStandardCompare($1.name) == .orderedAscending }
    }

    /// Labels alphabetically.
    var labels: [Label] {
        document.labels.sorted { $0.name.localizedStandardCompare($1.name) == .orderedAscending }
    }

    /// `MOB-12`.
    func key(for issue: Issue) -> String {
        "\(project(issue.projectId)?.key ?? "?")-\(issue.number)"
    }

    func openIssueCount(inProject projectID: UUID) -> Int {
        document.issues.filter { $0.projectId == projectID && $0.status.isOpen }.count
    }

    func overdueCount(inProject projectID: UUID, today: Date = AppClock.now) -> Int {
        document.issues.filter { $0.projectId == projectID && $0.isOverdue(today: today) }.count
    }

    func assignedIssueCount(for personID: UUID) -> Int {
        document.issues.filter { $0.assigneeId == personID }.count
    }

    func issueCount(for labelID: UUID) -> Int {
        document.issues.filter { $0.labelIds.contains(labelID) }.count
    }

    /// The project already using `key`, archived ones included (keys are unique).
    func project(usingKey key: String, excluding projectID: UUID? = nil) -> Project? {
        document.projects.first { $0.key == key && $0.id != projectID }
    }

    /// The label named `name`, compared case- and diacritic-insensitively.
    func label(named name: String, excluding labelID: UUID? = nil) -> Label? {
        document.labels.first {
            $0.id != labelID && $0.name.compare(name, options: [.caseInsensitive, .diacriticInsensitive]) == .orderedSame
        }
    }

    /// Recently viewed issues and pages in active projects, newest first, at most `limit` (§2.8).
    func recentItems(limit: Int = 50) -> [RecentItem] {
        let active = Set(activeProjects.map(\.id))
        let issues = document.issues.compactMap { issue -> RecentItem? in
            guard active.contains(issue.projectId), let viewed = issue.lastViewedAt else { return nil }
            return RecentItem(kind: .issue, id: issue.id, viewedAt: viewed)
        }
        let pages = document.pages.compactMap { page -> RecentItem? in
            guard active.contains(page.projectId), let viewed = page.lastViewedAt else { return nil }
            return RecentItem(kind: .page, id: page.id, viewedAt: viewed)
        }
        return Array((issues + pages).sorted { $0.viewedAt > $1.viewedAt }.prefix(limit))
    }

    // MARK: - Mutation core

    /// Applies `change` to the document as one step. If anything changed, posts one
    /// `didChangeNotification` and, when `undoManager` is given, registers the inverse under
    /// `actionName`. The inverse restores only the entities this step touched, and is itself
    /// performed through here, so redo comes for free.
    func perform(_ actionName: String, undoManager: UndoManager?, _ change: (inout StoreDocument) -> Void) {
        let before = document
        var after = document
        change(&after)
        let changes = StoreDocument.changes(from: before, to: after)
        guard !changes.isEmpty else { return }
        document = after
        if let undoManager {
            undoManager.registerUndo(withTarget: self) { store in
                store.perform(actionName, undoManager: undoManager) { document in
                    document.restore(changes, from: before)
                }
            }
            undoManager.setActionName(actionName)
        }
        didChange(changes)
    }

    private func didChange(_ change: StoreChange) {
        scheduleSave()
        NotificationCenter.default.post(name: Store.didChangeNotification, object: self, userInfo: [Store.changeKey: change])
    }

    // MARK: - Project commands

    @discardableResult
    func createProject(name: String, key: String, summary: String, symbolName: String, color: ProjectColor,
                       undoManager: UndoManager?, now: Date = AppClock.now) -> UUID {
        let id = UUID()
        perform("New Project", undoManager: undoManager) { document in
            let sortIndex = Rank.after(document.projects.filter { !$0.isArchived }.map(\.sortIndex))
            document.projects.append(Project(
                id: id, name: name, key: key, summary: summary, symbolName: symbolName, color: color,
                sortIndex: sortIndex, nextIssueNumber: 1, isArchived: false, archivedAt: nil,
                createdAt: now, updatedAt: now))
        }
        return id
    }

    func updateProject(_ id: UUID, name: String, key: String, summary: String, symbolName: String, color: ProjectColor,
                       undoManager: UndoManager?, now: Date = AppClock.now) {
        perform("Edit Project", undoManager: undoManager) { document in
            guard let index = document.projects.firstIndex(where: { $0.id == id }) else { return }
            var project = document.projects[index]
            project.name = name
            project.key = key
            project.summary = summary
            project.symbolName = symbolName
            project.color = color
            if project != document.projects[index] {
                project.updatedAt = now
                document.projects[index] = project
            }
        }
    }

    /// Hides the project everywhere and keeps its data (§2.7). Undoable.
    func archiveProject(_ id: UUID, undoManager: UndoManager?, now: Date = AppClock.now) {
        perform("Archive Project", undoManager: undoManager) { document in
            guard let index = document.projects.firstIndex(where: { $0.id == id }) else { return }
            document.projects[index].isArchived = true
            document.projects[index].archivedAt = now
        }
    }

    /// Restores the project to its old `sortIndex`.
    func unarchiveProject(_ id: UUID, undoManager: UndoManager?) {
        perform("Unarchive Project", undoManager: undoManager) { document in
            guard let index = document.projects.firstIndex(where: { $0.id == id }) else { return }
            document.projects[index].isArchived = false
            document.projects[index].archivedAt = nil
        }
    }

    /// Deletes an archived project with its issues and pages. Irreversible, so it clears
    /// the undo stack: older steps could otherwise resurrect parts of it.
    func deleteProjectPermanently(_ id: UUID, undoManager: UndoManager?) {
        perform("Delete Project", undoManager: nil) { document in
            document.projects.removeAll { $0.id == id }
            document.issues.removeAll { $0.projectId == id }
            document.pages.removeAll { $0.projectId == id }
        }
        undoManager?.removeAllActions()
    }

    /// Moves a project within the active list. `orderedIDs` is the list as displayed after the move.
    func moveProject(_ id: UUID, in orderedIDs: [UUID], undoManager: UndoManager?) {
        perform("Reorder", undoManager: undoManager) { document in
            let values = Dictionary(uniqueKeysWithValues: document.projects.map { ($0.id, $0.sortIndex) })
            let updates = Rank.place(id, in: orderedIDs, values: values)
            for index in document.projects.indices {
                if let value = updates[document.projects[index].id] {
                    document.projects[index].sortIndex = value
                }
            }
        }
    }

    /// Writes a whole new order (sidebar reordering reports only the final order).
    func setProjectOrder(_ orderedIDs: [UUID], undoManager: UndoManager?) {
        perform("Reorder", undoManager: undoManager) { document in
            let current = document.projects.filter { !$0.isArchived }.sorted { $0.sortIndex < $1.sortIndex }.map(\.id)
            guard current != orderedIDs else { return }
            let values = Dictionary(uniqueKeysWithValues: zip(orderedIDs, Rank.rebalanced(count: orderedIDs.count).map { $0 + Rank.step }))
            for index in document.projects.indices {
                if let value = values[document.projects[index].id] {
                    document.projects[index].sortIndex = value
                }
            }
        }
    }

    // MARK: - Issue commands

    /// Creates an issue at the bottom of the backlog and of its column (`max + 1024`, §2.8).
    /// The issue number is taken in a step of its own that undo doesn't revert, so numbers are
    /// never reused (§2.2).
    @discardableResult
    func createIssue(in projectID: UUID, draft: IssueDraft, undoManager: UndoManager?, now: Date = AppClock.now) -> UUID? {
        guard let number = project(projectID)?.nextIssueNumber else { return nil }
        perform("Take Issue Number", undoManager: nil) { document in
            guard let index = document.projects.firstIndex(where: { $0.id == projectID }) else { return }
            document.projects[index].nextIssueNumber += 1
        }
        let id = UUID()
        perform("New Issue", undoManager: undoManager) { document in
            let rank = Rank.after(document.issues.filter { $0.projectId == projectID }.map(\.rank))
            document.issues.append(Issue(
                id: id, projectId: projectID, number: number, type: draft.type, title: draft.normalizedTitle,
                descriptionMarkdown: String(draft.descriptionMarkdown.prefix(IssueDraft.descriptionLimit)),
                status: draft.status, priority: draft.priority, assigneeId: draft.assigneeId,
                labelIds: Array(draft.labelIds.prefix(IssueDraft.labelLimit)), dueDate: draft.dueDate, rank: rank,
                createdAt: now, updatedAt: now, completedAt: draft.status == .done ? now : nil, lastViewedAt: nil))
        }
        return id
    }

    /// Saves every field of the editor as one "Edit Issue" step (§4.11).
    func updateIssue(_ id: UUID, with draft: IssueDraft, undoManager: UndoManager?, now: Date = AppClock.now) {
        updateIssues([id], actionName: "Edit Issue", undoManager: undoManager, now: now) { issue in
            issue.type = draft.type
            issue.title = draft.normalizedTitle
            issue.descriptionMarkdown = String(draft.descriptionMarkdown.prefix(IssueDraft.descriptionLimit))
            issue.status = draft.status
            issue.priority = draft.priority
            issue.assigneeId = draft.assigneeId
            issue.labelIds = Array(draft.labelIds.prefix(IssueDraft.labelLimit))
            issue.dueDate = draft.dueDate
        }
    }

    /// Applies `change` to several issues as one step. Bumps `updatedAt` on the issues whose
    /// fields changed, and keeps `completedAt` in step with the status (§2.3).
    func updateIssues(_ ids: [UUID], actionName: String, undoManager: UndoManager?, now: Date = AppClock.now,
                      _ change: @escaping (inout Issue) -> Void) {
        let idSet = Set(ids)
        perform(actionName, undoManager: undoManager) { document in
            for index in document.issues.indices where idSet.contains(document.issues[index].id) {
                let before = document.issues[index]
                var issue = before
                change(&issue)
                guard issue != before else { continue }
                if issue.status != before.status {
                    issue.completedAt = issue.status == .done ? now : nil
                }
                issue.updatedAt = now
                document.issues[index] = issue
            }
        }
    }

    /// Changes status and keeps rank (D8): menus, pop-ups, swipes, keyboard.
    func setStatus(_ status: IssueStatus, forIssue id: UUID, undoManager: UndoManager?, now: Date = AppClock.now) {
        updateIssues([id], actionName: "Change Status", undoManager: undoManager, now: now) { $0.status = status }
    }

    func setPriority(_ priority: IssuePriority, forIssue id: UUID, undoManager: UndoManager?) {
        updateIssues([id], actionName: "Change Priority", undoManager: undoManager) { $0.priority = priority }
    }

    func setType(_ type: IssueType, forIssue id: UUID, undoManager: UndoManager?) {
        updateIssues([id], actionName: "Change Type", undoManager: undoManager) { $0.type = type }
    }

    func setAssignee(_ personID: UUID?, forIssue id: UUID, undoManager: UndoManager?) {
        updateIssues([id], actionName: "Change Assignee", undoManager: undoManager) { $0.assigneeId = personID }
    }

    func setLabels(_ labelIDs: [UUID], forIssue id: UUID, undoManager: UndoManager?) {
        updateIssues([id], actionName: "Change Labels", undoManager: undoManager) {
            $0.labelIds = Array(labelIDs.prefix(IssueDraft.labelLimit))
        }
    }

    func setDueDate(_ dueDate: String?, forIssue id: UUID, undoManager: UndoManager?) {
        updateIssues([id], actionName: "Change Due Date", undoManager: undoManager) { $0.dueDate = dueDate }
    }

    /// Deletes an issue. Undo restores it with the same `id`, `number` and `rank`.
    func deleteIssue(_ id: UUID, undoManager: UndoManager?) {
        deleteIssues([id], undoManager: undoManager)
    }

    func deleteIssues(_ ids: [UUID], undoManager: UndoManager?) {
        let idSet = Set(ids)
        perform(ids.count == 1 ? "Delete Issue" : "Delete Issues", undoManager: undoManager) { document in
            document.issues.removeAll { idSet.contains($0.id) }
        }
    }

    /// Places `ids` (keeping their order) between two neighbours of the destination list as
    /// displayed: the Backlog (filtered rows only) or a board column, with the moved issues
    /// excluded. A board drop also sets the column's status (D8). If the gap gets too small,
    /// every issue in the project is renumbered in the same write (§2.8).
    func moveIssues(_ ids: [UUID], after previousID: UUID?, before nextID: UUID?, status: IssueStatus? = nil,
                    actionName: String, undoManager: UndoManager?, now: Date = AppClock.now) {
        guard let projectID = ids.first.flatMap(issue)?.projectId else { return }
        perform(actionName, undoManager: undoManager) { document in
            let movedSet = Set(ids)
            let rankByID = Dictionary(uniqueKeysWithValues: document.issues.map { ($0.id, $0.rank) })
            let previous = previousID.flatMap { rankByID[$0] }
            let next = nextID.flatMap { rankByID[$0] }
            var updates: [UUID: Double] = [:]
            if let values = Rank.values(inserting: ids.count, between: previous, and: next) {
                updates = Dictionary(uniqueKeysWithValues: zip(ids, values))
            } else {
                // Renumber the whole project, keeping the order, with the moved block in place.
                var order = document.issues.filter { $0.projectId == projectID && !movedSet.contains($0.id) }
                    .sorted { $0.rank < $1.rank }.map(\.id)
                let insertAt: Int
                if let previousID, let index = order.firstIndex(of: previousID) {
                    insertAt = index + 1
                } else if let nextID, let index = order.firstIndex(of: nextID) {
                    insertAt = index
                } else {
                    insertAt = order.count
                }
                order.insert(contentsOf: ids, at: insertAt)
                updates = Dictionary(uniqueKeysWithValues: zip(order, Rank.rebalanced(count: order.count)))
            }
            for index in document.issues.indices {
                let id = document.issues[index].id
                if let rank = updates[id] { document.issues[index].rank = rank }
                if let status, movedSet.contains(id), document.issues[index].status != status {
                    document.issues[index].status = status
                    document.issues[index].completedAt = status == .done ? now : nil
                    document.issues[index].updatedAt = now
                }
            }
        }
    }

    /// `min(rank in project) − 1024` (§2.8).
    func moveIssueToTop(_ id: UUID, undoManager: UndoManager?) {
        guard let projectID = issue(id)?.projectId else { return }
        perform("Move to Top", undoManager: undoManager) { document in
            let others = document.issues.filter { $0.projectId == projectID && $0.id != id }.map(\.rank)
            guard let index = document.issues.firstIndex(where: { $0.id == id }) else { return }
            if let lowest = others.min(), document.issues[index].rank < lowest { return }
            document.issues[index].rank = Rank.before(others)
        }
    }

    /// `max(rank in project) + 1024` (§2.8).
    func moveIssueToBottom(_ id: UUID, undoManager: UndoManager?) {
        guard let projectID = issue(id)?.projectId else { return }
        perform("Move to Bottom", undoManager: undoManager) { document in
            let others = document.issues.filter { $0.projectId == projectID && $0.id != id }.map(\.rank)
            guard let index = document.issues.firstIndex(where: { $0.id == id }) else { return }
            if let highest = others.max(), document.issues[index].rank > highest { return }
            document.issues[index].rank = Rank.after(others)
        }
    }

    // MARK: - Page commands

    /// Appends a page as the last of its siblings. An empty title becomes "Untitled" (§2.4).
    @discardableResult
    func createPage(in projectID: UUID, parentID: UUID?, title: String, undoManager: UndoManager?, now: Date = AppClock.now) -> UUID {
        let id = UUID()
        perform("New Page", undoManager: undoManager) { document in
            let siblings = document.pages.filter { $0.projectId == projectID && $0.parentId == parentID }.map(\.sortIndex)
            document.pages.append(Page(id: id, projectId: projectID, parentId: parentID, title: Store.pageTitle(title), bodyMarkdown: "",
                                       sortIndex: Rank.after(siblings), createdAt: now, updatedAt: now, lastViewedAt: nil))
        }
        return id
    }

    /// 1–120 characters after trimming; empty becomes "Untitled".
    static func pageTitle(_ raw: String) -> String {
        let trimmed = raw.trimmingCharacters(in: .whitespacesAndNewlines)
        return trimmed.isEmpty ? "Untitled" : String(trimmed.prefix(120))
    }

    func renamePage(_ id: UUID, to title: String, undoManager: UndoManager?, now: Date = AppClock.now) {
        perform("Rename Page", undoManager: undoManager) { document in
            guard let index = document.pages.firstIndex(where: { $0.id == id }) else { return }
            let title = Store.pageTitle(title)
            guard document.pages[index].title != title else { return }
            document.pages[index].title = title
            document.pages[index].updatedAt = now
        }
    }

    /// Saves the editor's text as one "Edit Page" step; bumps `updatedAt`.
    func updatePageBody(_ id: UUID, to body: String, undoManager: UndoManager?, now: Date = AppClock.now) {
        perform("Edit Page", undoManager: undoManager) { document in
            guard let index = document.pages.firstIndex(where: { $0.id == id }) else { return }
            let body = String(body.prefix(100_000))
            guard document.pages[index].bodyMarkdown != body else { return }
            document.pages[index].bodyMarkdown = body
            document.pages[index].updatedAt = now
        }
    }

    /// Deletes the page and its whole subtree; undo restores them all (§2.7).
    func deletePage(_ id: UUID, undoManager: UndoManager?) {
        let ids = Set([id] + descendantPages(of: id).map(\.id))
        perform(ids.count == 1 ? "Delete Page" : "Delete Pages", undoManager: undoManager) { document in
            document.pages.removeAll { ids.contains($0.id) }
        }
    }

    /// Whether `pageID` may move under `parentID`: same project, and not itself or one of its
    /// descendants (no cycles, §2.4).
    func canMovePage(_ pageID: UUID, toParent parentID: UUID?) -> Bool {
        guard let page = page(pageID) else { return false }
        guard let parentID else { return true }
        guard let parent = self.page(parentID), parent.projectId == page.projectId else { return false }
        return parentID != pageID && !descendantPages(of: pageID).contains { $0.id == parentID }
    }

    /// Moves a page under `parentID`, before `nextSiblingID` (or last when `nil`). Siblings are
    /// renumbered in the same write if the gap gets too small. Doesn't bump `updatedAt` (§2.4).
    func movePage(_ id: UUID, toParent parentID: UUID?, before nextSiblingID: UUID? = nil, undoManager: UndoManager?) {
        guard canMovePage(id, toParent: parentID), let projectID = page(id)?.projectId else { return }
        perform("Move Page", undoManager: undoManager) { document in
            var siblings = document.pages.filter { $0.projectId == projectID && $0.parentId == parentID && $0.id != id }
                .sorted { $0.sortIndex < $1.sortIndex }.map(\.id)
            let insertAt = nextSiblingID.flatMap { siblings.firstIndex(of: $0) } ?? siblings.count
            siblings.insert(id, at: insertAt)
            let values = Dictionary(uniqueKeysWithValues: document.pages.map { ($0.id, $0.sortIndex) })
            let updates = Rank.place(id, in: siblings, values: values)
            for index in document.pages.indices {
                let pageID = document.pages[index].id
                if pageID == id { document.pages[index].parentId = parentID }
                if let value = updates[pageID] { document.pages[index].sortIndex = value }
            }
        }
    }

    /// Move Up / Move Down: swaps places with the neighbouring sibling.
    func movePage(_ id: UUID, bySiblings offset: Int, undoManager: UndoManager?) {
        guard let page = page(id) else { return }
        var siblings = childPages(of: page.parentId, inProject: page.projectId).map(\.id)
        guard let index = siblings.firstIndex(of: id), siblings.indices.contains(index + offset) else { return }
        siblings.remove(at: index)
        let newIndex = index + offset
        movePage(id, toParent: page.parentId, before: newIndex < siblings.count ? siblings[newIndex] : nil, undoManager: undoManager)
    }

    // MARK: - Recent

    /// Set when Issue Detail appears. Not undoable, and doesn't bump `updatedAt`.
    func markIssueViewed(_ id: UUID, now: Date = AppClock.now) {
        perform("View Issue", undoManager: nil) { document in
            guard let index = document.issues.firstIndex(where: { $0.id == id }) else { return }
            document.issues[index].lastViewedAt = now
        }
    }

    /// Set when the Page screen appears in read mode.
    func markPageViewed(_ id: UUID, now: Date = AppClock.now) {
        perform("View Page", undoManager: nil) { document in
            guard let index = document.pages.firstIndex(where: { $0.id == id }) else { return }
            document.pages[index].lastViewedAt = now
        }
    }

    func removeFromRecent(_ item: RecentItem, undoManager: UndoManager?) {
        perform("Remove from Recent", undoManager: undoManager) { document in
            Store.clearViewed(ids: [item.id], in: &document)
        }
    }

    func clearRecents(undoManager: UndoManager?) {
        let ids = Set(recentItems().map(\.id))
        perform("Clear Recents", undoManager: undoManager) { document in
            Store.clearViewed(ids: ids, in: &document)
        }
    }

    private static func clearViewed(ids: Set<UUID>, in document: inout StoreDocument) {
        for index in document.issues.indices where ids.contains(document.issues[index].id) {
            document.issues[index].lastViewedAt = nil
        }
        for index in document.pages.indices where ids.contains(document.pages[index].id) {
            document.pages[index].lastViewedAt = nil
        }
    }

    // MARK: - People

    @discardableResult
    func addPerson(named name: String, undoManager: UndoManager?, now: Date = AppClock.now) -> UUID {
        let id = UUID()
        perform("Add Person", undoManager: undoManager) { document in
            document.people.append(Person(id: id, name: name, createdAt: now))
        }
        return id
    }

    func renamePerson(_ id: UUID, to name: String, undoManager: UndoManager?) {
        perform("Rename Person", undoManager: undoManager) { document in
            guard let index = document.people.firstIndex(where: { $0.id == id }) else { return }
            document.people[index].name = name
        }
    }

    /// Issues assigned to the person become Unassigned (§2.7).
    func deletePerson(_ id: UUID, undoManager: UndoManager?, now: Date = AppClock.now) {
        perform("Delete Person", undoManager: undoManager) { document in
            document.people.removeAll { $0.id == id }
            for index in document.issues.indices where document.issues[index].assigneeId == id {
                document.issues[index].assigneeId = nil
                document.issues[index].updatedAt = now
            }
        }
    }

    // MARK: - Labels

    @discardableResult
    func addLabel(named name: String, undoManager: UndoManager?, now: Date = AppClock.now) -> UUID {
        let id = UUID()
        perform("New Label", undoManager: undoManager) { document in
            document.labels.append(Label(id: id, name: Label.normalizedName(name), createdAt: now))
        }
        return id
    }

    func renameLabel(_ id: UUID, to name: String, undoManager: UndoManager?) {
        perform("Rename Label", undoManager: undoManager) { document in
            guard let index = document.labels.firstIndex(where: { $0.id == id }) else { return }
            document.labels[index].name = Label.normalizedName(name)
        }
    }

    /// The label is removed from every issue (§2.7).
    func deleteLabel(_ id: UUID, undoManager: UndoManager?, now: Date = AppClock.now) {
        perform("Delete Label", undoManager: undoManager) { document in
            document.labels.removeAll { $0.id == id }
            for index in document.issues.indices where document.issues[index].labelIds.contains(id) {
                document.issues[index].labelIds.removeAll { $0 == id }
                document.issues[index].updatedAt = now
            }
        }
    }

    // MARK: - Data

    /// Adds the three sample projects again. Your own projects aren't changed (§4.7).
    func restoreSampleData(undoManager: UndoManager?, now: Date = AppClock.now) {
        perform("Restore Sample Data", undoManager: undoManager) { document in
            SeedData.add(to: &document, now: now)
        }
    }

    /// Deletes everything. Irreversible, so it clears the undo stack.
    func eraseAllData(undoManager: UndoManager?) {
        perform("Erase All Data", undoManager: nil) { document in
            let seededAt = document.seededAt
            document = StoreDocument()
            document.seededAt = seededAt
        }
        undoManager?.removeAllActions()
    }

    /// The document as pretty-printed JSON (Export Data).
    func exportedJSON() -> Data {
        (try? Store.encoder.encode(document)) ?? Data()
    }

    // MARK: - Persistence

    private func scheduleSave() {
        guard fileURL != nil else { return }
        pendingSave?.cancel()
        let work = DispatchWorkItem { [weak self] in self?.save() }
        pendingSave = work
        DispatchQueue.main.asyncAfter(deadline: .now() + 0.5, execute: work)
    }

    /// Writes any pending change now (scene entering the background).
    func flush() {
        guard let pendingSave else { return }
        pendingSave.cancel()
        save()
    }

    private func save() {
        pendingSave = nil
        guard let fileURL else { return }
        do {
            try FileManager.default.createDirectory(at: fileURL.deletingLastPathComponent(), withIntermediateDirectories: true)
            try Store.encoder.encode(document).write(to: fileURL, options: .atomic)
        } catch {
            print("[store] save failed: \(error)")
        }
    }

    nonisolated(unsafe) private static let dateFormatter: ISO8601DateFormatter = {
        let formatter = ISO8601DateFormatter()
        formatter.formatOptions = [.withInternetDateTime, .withFractionalSeconds]
        return formatter
    }()

    static let encoder: JSONEncoder = {
        let encoder = JSONEncoder()
        encoder.outputFormatting = [.prettyPrinted, .sortedKeys]
        encoder.dateEncodingStrategy = .custom { date, encoder in
            var container = encoder.singleValueContainer()
            try container.encode(Store.dateFormatter.string(from: date))
        }
        return encoder
    }()

    static let decoder: JSONDecoder = {
        let decoder = JSONDecoder()
        decoder.dateDecodingStrategy = .custom { decoder in
            let container = try decoder.singleValueContainer()
            let string = try container.decode(String.self)
            guard let date = Store.dateFormatter.date(from: string) else {
                throw DecodingError.dataCorruptedError(in: container, debugDescription: "Not an ISO 8601 date: \(string)")
            }
            return date
        }
        return decoder
    }()
}
