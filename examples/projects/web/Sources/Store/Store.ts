import { NotificationCenter, NSNotification, type UndoManager } from 'uikit-lit';
import { StoreDocument, isEqual, type UUID } from '../Model/StoreDocument.js';
import { Project } from '../Model/Project.js';
import { Issue } from '../Model/Issue.js';
import { IssueDraft } from '../Model/IssueDraft.js';
import type { IssuePriority } from '../Model/IssuePriority.js';
import type { IssueType } from '../Model/IssueType.js';
import { Page } from '../Model/Page.js';
import { Person } from '../Model/Person.js';
import { Label } from '../Model/Label.js';
import { IssueStatus } from '../Model/IssueStatus.js';
import type { ProjectColor } from '../Model/ProjectColor.js';
import { RecentItem } from '../Model/RecentItem.js';
import { StoreChange } from './StoreChange.js';
import { Rank } from './Rank.js';
import { SeedData } from './SeedData.js';
import { AppClock } from '../App/AppClock.js';

type Undo = { undoManager: UndoManager | null };

/**
 * The app's single source of truth (§2.7, D19).
 *
 * - One JSON document under one localStorage key (Swift: `Application Support/Projects/store.json`), written
 *   atomically, debounced by 0.5 s and flushed when the scene enters the background.
 * - Every mutation goes through `perform(_:undoManager:_:)`, which posts one
 *   `didChangeNotification` carrying the changed IDs and registers the inverse on the
 *   given `UndoManager` (§4.1.7). Undo restores exactly the entities the command touched.
 */
export class Store {
  static #shared: Store | null = null;
  /** Store.shared (lazy, as a Swift `static let` is). */
  static get shared(): Store { return (Store.#shared ??= new Store({ storageKey: Store.defaultStorageKey })); }

  static readonly didChangeNotification = NSNotification.Name('Store.didChange');
  /** `userInfo` key for the `StoreChange` payload. */
  static readonly changeKey = 'change';

  /** The localStorage key (Swift: `defaultFileURL`). */
  static readonly defaultStorageKey = 'Projects/store.json';

  #document: StoreDocument;
  get document(): StoreDocument { return this.#document; }
  readonly storageKey: string | null;
  #pendingSave: ReturnType<typeof setTimeout> | null = null;

  /**
   * Store(storageKey:now:) loads the document under `storageKey`, or seeds it on first launch (§9); pass null for an
   * in-memory store. Store(document:) wraps a document in memory.
   */
  constructor(init: { storageKey: string | null; now?: Date } | { document: StoreDocument }) {
    if ('document' in init) {
      this.storageKey = null;
      this.#document = init.document;
      return;
    }
    this.storageKey = init.storageKey;
    const stored = init.storageKey ? storage()?.getItem(init.storageKey) ?? null : null;
    const document = stored ? Store.decode(stored) : null;
    if (document) {
      this.#document = document;
    } else {
      this.#document = SeedData.document(init.now ?? AppClock.now);
      if (init.storageKey !== null) this.save();
    }
  }

  // MARK: - Queries

  /** Active projects in Projects list and sidebar order (`sortIndex` ascending). */
  get activeProjects(): Project[] {
    return this.document.projects.filter((p) => !p.isArchived).sort((a, b) => a.sortIndex - b.sortIndex);
  }

  /** Archived projects, most recently archived first. */
  get archivedProjects(): Project[] {
    return this.document.projects.filter((p) => p.isArchived).sort((a, b) => (b.archivedAt?.getTime() ?? -Infinity) - (a.archivedAt?.getTime() ?? -Infinity));
  }

  project(id: UUID): Project | null {
    return this.document.projects.find((p) => p.id === id) ?? null;
  }

  issue(id: UUID): Issue | null {
    return this.document.issues.find((i) => i.id === id) ?? null;
  }

  page(id: UUID): Page | null {
    return this.document.pages.find((p) => p.id === id) ?? null;
  }

  person(id: UUID): Person | null {
    return this.document.people.find((p) => p.id === id) ?? null;
  }

  label(id: UUID): Label | null {
    return this.document.labels.find((l) => l.id === id) ?? null;
  }

  /** Issues of a project, by `rank` ascending. */
  issues(inProject: UUID): Issue[] {
    return this.document.issues.filter((i) => i.projectId === inProject).sort((a, b) => a.rank - b.rank);
  }

  pages(inProject: UUID): Page[] {
    return this.document.pages.filter((p) => p.projectId === inProject);
  }

  /** People by name (`localizedStandardCompare`). */
  get people(): Person[] {
    return [...this.document.people].sort((a, b) => localizedStandardCompare(a.name, b.name));
  }

  /** Labels alphabetically. */
  get labels(): Label[] {
    return [...this.document.labels].sort((a, b) => localizedStandardCompare(a.name, b.name));
  }

  /** `MOB-12`. */
  key(issue: Issue): string {
    return `${this.project(issue.projectId)?.key ?? '?'}-${issue.number}`;
  }

  openIssueCount(inProject: UUID): number {
    return this.document.issues.filter((i) => i.projectId === inProject && i.status.isOpen).length;
  }

  overdueCount(inProject: UUID, options: { today?: Date } = {}): number {
    return this.document.issues.filter((i) => i.projectId === inProject && i.isOverdue(options.today ?? AppClock.now)).length;
  }

  assignedIssueCount(personID: UUID): number {
    return this.document.issues.filter((i) => i.assigneeId === personID).length;
  }

  issueCount(labelID: UUID): number {
    return this.document.issues.filter((i) => i.labelIds.includes(labelID)).length;
  }

  /** The project already using `key`, archived ones included (keys are unique). */
  projectUsingKey(key: string, options: { excluding?: UUID | null } = {}): Project | null {
    return this.document.projects.find((p) => p.key === key && p.id !== options.excluding) ?? null;
  }

  /** The label named `name`, compared case- and diacritic-insensitively. */
  /** Sibling pages under `parentID` (`null` = top level), by `sortIndex`. */
  childPages(parentID: UUID | null, options: { inProject: UUID }): Page[] {
    return this.document.pages.filter((p) => p.projectId === options.inProject && p.parentId === parentID).sort((a, b) => a.sortIndex - b.sortIndex);
  }

  /** Every page below `pageID`, depth first. */
  descendantPages(pageID: UUID): Page[] {
    const page = this.page(pageID);
    if (!page) return [];
    return this.childPages(pageID, { inProject: page.projectId }).flatMap((child) => [child, ...this.descendantPages(child.id)]);
  }

  /** The page's ancestors, root first (the breadcrumb). */
  ancestorPages(pageID: UUID): Page[] {
    const ancestors: Page[] = [];
    const parentOf = (page: Page | null) => (page?.parentId ? this.page(page.parentId) : null);
    let current = parentOf(this.page(pageID));
    while (current && !ancestors.some((a) => a.id === current!.id)) {
      ancestors.unshift(current);
      current = parentOf(current);
    }
    return ancestors;
  }

  /** `issue(withKey:)`: the issue with this displayed key (`MOB-4`) in an active project, if any. */
  issueWithKey(key: string): Issue | null {
    const parts = key.toUpperCase().split('-');
    const number = parts.length === 2 && /^\d+$/.test(parts[1]) ? Number(parts[1]) : null;
    if (number === null) return null;
    const project = this.document.projects.find((p) => p.key === parts[0] && !p.isArchived);
    if (!project) return null;
    return this.document.issues.find((i) => i.projectId === project.id && i.number === number) ?? null;
  }

  labelNamed(name: string, options: { excluding?: UUID | null } = {}): Label | null {
    return this.document.labels.find((l) => l.id !== options.excluding && l.name.localeCompare(name, undefined, { sensitivity: 'base' }) === 0) ?? null;
  }

  /** Recently viewed issues and pages in active projects, newest first, at most `limit` (§2.8). */
  recentItems(options: { limit?: number } = {}): RecentItem[] {
    const limit = options.limit ?? 50;
    const active = new Set(this.activeProjects.map((p) => p.id));
    const issues = this.document.issues.flatMap((issue) => {
      if (!active.has(issue.projectId) || !issue.lastViewedAt) return [];
      return [new RecentItem('issue', issue.id, issue.lastViewedAt)];
    });
    const pages = this.document.pages.flatMap((page) => {
      if (!active.has(page.projectId) || !page.lastViewedAt) return [];
      return [new RecentItem('page', page.id, page.lastViewedAt)];
    });
    return [...issues, ...pages].sort((a, b) => b.viewedAt.getTime() - a.viewedAt.getTime()).slice(0, limit);
  }

  // MARK: - Mutation core

  /**
   * Applies `change` to the document as one step. If anything changed, posts one
   * `didChangeNotification` and, when `undoManager` is given, registers the inverse under
   * `actionName`. The inverse restores only the entities this step touched, and is itself
   * performed through here, so redo comes for free.
   *
   * `change` mutates a copy of the document (Swift's `inout`); returning a document replaces it.
   */
  perform(actionName: string, options: Undo, change: (document: StoreDocument) => StoreDocument | void) {
    const before = this.document;
    let after = this.document.copy();
    after = change(after) ?? after;
    const changes = StoreDocument.changes(before, after);
    if (changes.isEmpty) return;
    this.#document = after;
    const { undoManager } = options;
    if (undoManager) {
      undoManager.registerUndo(this, (store) => {
        store.perform(actionName, { undoManager }, (document) => {
          document.restore(changes, before);
        });
      });
      undoManager.setActionName(actionName);
    }
    this.didChange(changes);
  }

  private didChange(change: StoreChange) {
    this.scheduleSave();
    NotificationCenter.default.post({ name: Store.didChangeNotification, object: this, userInfo: { [Store.changeKey]: change } });
  }

  // MARK: - Project commands

  createProject(options: { name: string; key: string; summary: string; symbolName: string; color: ProjectColor } & Undo & { now?: Date }): UUID {
    const { name, key, summary, symbolName, color, undoManager, now = AppClock.now } = options;
    const id = crypto.randomUUID();
    this.perform('New Project', { undoManager }, (document) => {
      const sortIndex = Rank.after(document.projects.filter((p) => !p.isArchived).map((p) => p.sortIndex));
      document.projects.push(new Project({
        id, name, key, summary, symbolName, color,
        sortIndex, nextIssueNumber: 1, isArchived: false, archivedAt: null,
        createdAt: now, updatedAt: now,
      }));
    });
    return id;
  }

  updateProject(id: UUID, options: { name: string; key: string; summary: string; symbolName: string; color: ProjectColor } & Undo & { now?: Date }) {
    const { name, key, summary, symbolName, color, undoManager, now = AppClock.now } = options;
    this.perform('Edit Project', { undoManager }, (document) => {
      const index = document.projects.findIndex((p) => p.id === id);
      if (index < 0) return;
      const project = document.projects[index].copy();
      project.name = name;
      project.key = key;
      project.summary = summary;
      project.symbolName = symbolName;
      project.color = color;
      if (!isEqual(project, document.projects[index])) {
        project.updatedAt = now;
        document.projects[index] = project;
      }
    });
  }

  /** Hides the project everywhere and keeps its data (§2.7). Undoable. */
  archiveProject(id: UUID, options: Undo & { now?: Date }) {
    const now = options.now ?? AppClock.now;
    this.perform('Archive Project', options, (document) => {
      const project = document.projects.find((p) => p.id === id);
      if (!project) return;
      project.isArchived = true;
      project.archivedAt = now;
    });
  }

  /** Restores the project to its old `sortIndex`. */
  unarchiveProject(id: UUID, options: Undo) {
    this.perform('Unarchive Project', options, (document) => {
      const project = document.projects.find((p) => p.id === id);
      if (!project) return;
      project.isArchived = false;
      project.archivedAt = null;
    });
  }

  /**
   * Deletes an archived project with its issues and pages. Irreversible, so it clears
   * the undo stack: older steps could otherwise resurrect parts of it.
   */
  deleteProjectPermanently(id: UUID, options: Undo) {
    this.perform('Delete Project', { undoManager: null }, (document) => {
      document.projects = document.projects.filter((p) => p.id !== id);
      document.issues = document.issues.filter((i) => i.projectId !== id);
      document.pages = document.pages.filter((p) => p.projectId !== id);
    });
    options.undoManager?.removeAllActions();
  }

  /** Moves a project within the active list. `orderedIDs` is the list as displayed after the move. */
  moveProject(id: UUID, options: { in: UUID[] } & Undo) {
    this.perform('Reorder', options, (document) => {
      const values = new Map(document.projects.map((p) => [p.id, p.sortIndex]));
      const updates = Rank.place(id, { in: options.in, values });
      for (const project of document.projects) {
        const value = updates.get(project.id);
        if (value !== undefined) project.sortIndex = value;
      }
    });
  }

  /** Writes a whole new order (sidebar reordering reports only the final order). */
  setProjectOrder(orderedIDs: UUID[], options: Undo) {
    this.perform('Reorder', options, (document) => {
      const current = document.projects.filter((p) => !p.isArchived).sort((a, b) => a.sortIndex - b.sortIndex).map((p) => p.id);
      if (isEqual(current, orderedIDs)) return;
      const rebalanced = Rank.rebalanced(orderedIDs.length).map((v) => v + Rank.step);
      const values = new Map(orderedIDs.map((id, i) => [id, rebalanced[i]]));
      for (const project of document.projects) {
        const value = values.get(project.id);
        if (value !== undefined) project.sortIndex = value;
      }
    });
  }

  // MARK: - Issue commands

  /**
   * Creates an issue at the bottom of the backlog and of its column (`max + 1024`, §2.8).
   * The issue number is taken in a step of its own that undo doesn't revert, so numbers are
   * never reused (§2.2).
   */
  createIssue(options: { in: UUID; draft: IssueDraft } & Undo & { now?: Date }): UUID | null {
    const { in: projectID, draft } = options;
    const now = options.now ?? AppClock.now;
    const number = this.project(projectID)?.nextIssueNumber;
    if (number === undefined) return null;
    this.perform('Take Issue Number', { undoManager: null }, (document) => {
      const project = document.projects.find((p) => p.id === projectID);
      if (!project) return;
      project.nextIssueNumber += 1;
    });
    const id = crypto.randomUUID();
    this.perform('New Issue', options, (document) => {
      const rank = Rank.after(document.issues.filter((i) => i.projectId === projectID).map((i) => i.rank));
      document.issues.push(new Issue({
        id, projectId: projectID, number, type: draft.type, title: draft.normalizedTitle,
        descriptionMarkdown: [...draft.descriptionMarkdown].slice(0, IssueDraft.descriptionLimit).join(''),
        status: draft.status, priority: draft.priority, assigneeId: draft.assigneeId,
        labelIds: draft.labelIds.slice(0, IssueDraft.labelLimit), dueDate: draft.dueDate, rank,
        createdAt: now, updatedAt: now, completedAt: draft.status === IssueStatus.done ? now : null, lastViewedAt: null,
      }));
    });
    return id;
  }

  /** Saves every field of the editor as one "Edit Issue" step (§4.11). */
  updateIssue(id: UUID, options: { with: IssueDraft } & Undo & { now?: Date }) {
    const draft = options.with;
    this.updateIssues([id], { actionName: 'Edit Issue', undoManager: options.undoManager, now: options.now }, (issue) => {
      issue.type = draft.type;
      issue.title = draft.normalizedTitle;
      issue.descriptionMarkdown = [...draft.descriptionMarkdown].slice(0, IssueDraft.descriptionLimit).join('');
      issue.status = draft.status;
      issue.priority = draft.priority;
      issue.assigneeId = draft.assigneeId;
      issue.labelIds = draft.labelIds.slice(0, IssueDraft.labelLimit);
      issue.dueDate = draft.dueDate;
    });
  }

  /**
   * Applies `change` to several issues as one step. Bumps `updatedAt` on the issues whose
   * fields changed, and keeps `completedAt` in step with the status (§2.3).
   */
  updateIssues(ids: UUID[], options: { actionName: string } & Undo & { now?: Date }, change: (issue: Issue) => void) {
    const idSet = new Set(ids);
    const now = options.now ?? AppClock.now;
    this.perform(options.actionName, options, (document) => {
      document.issues.forEach((before, index) => {
        if (!idSet.has(before.id)) return;
        const issue = before.copy();
        change(issue);
        if (isEqual(issue, before)) return;
        if (issue.status !== before.status) {
          issue.completedAt = issue.status === IssueStatus.done ? now : null;
        }
        issue.updatedAt = now;
        document.issues[index] = issue;
      });
    });
  }

  /** Changes status and keeps rank (D8): menus, pop-ups, swipes, keyboard. */
  setStatus(status: IssueStatus, options: { forIssue: UUID } & Undo & { now?: Date }) {
    this.updateIssues([options.forIssue], { actionName: 'Change Status', undoManager: options.undoManager, now: options.now }, (issue) => { issue.status = status; });
  }

  setPriority(priority: IssuePriority, options: { forIssue: UUID } & Undo) {
    this.updateIssues([options.forIssue], { actionName: 'Change Priority', undoManager: options.undoManager }, (issue) => { issue.priority = priority; });
  }

  setType(type: IssueType, options: { forIssue: UUID } & Undo) {
    this.updateIssues([options.forIssue], { actionName: 'Change Type', undoManager: options.undoManager }, (issue) => { issue.type = type; });
  }

  setAssignee(personID: UUID | null, options: { forIssue: UUID } & Undo) {
    this.updateIssues([options.forIssue], { actionName: 'Change Assignee', undoManager: options.undoManager }, (issue) => { issue.assigneeId = personID; });
  }

  setLabels(labelIDs: UUID[], options: { forIssue: UUID } & Undo) {
    this.updateIssues([options.forIssue], { actionName: 'Change Labels', undoManager: options.undoManager }, (issue) => {
      issue.labelIds = labelIDs.slice(0, IssueDraft.labelLimit);
    });
  }

  setDueDate(dueDate: string | null, options: { forIssue: UUID } & Undo) {
    this.updateIssues([options.forIssue], { actionName: 'Change Due Date', undoManager: options.undoManager }, (issue) => { issue.dueDate = dueDate; });
  }

  /** Deletes an issue. Undo restores it with the same `id`, `number` and `rank`. */
  deleteIssue(id: UUID, options: Undo) {
    this.deleteIssues([id], options);
  }

  deleteIssues(ids: UUID[], options: Undo) {
    const idSet = new Set(ids);
    this.perform(ids.length === 1 ? 'Delete Issue' : 'Delete Issues', options, (document) => {
      document.issues = document.issues.filter((i) => !idSet.has(i.id));
    });
  }

  /**
   * Places `ids` (keeping their order) between two neighbours of the destination list as
   * displayed: the Backlog (filtered rows only) or a board column, with the moved issues
   * excluded. A board drop also sets the column's status (D8). If the gap gets too small,
   * every issue in the project is renumbered in the same write (§2.8).
   */
  moveIssues(ids: UUID[], options: { after: UUID | null; before: UUID | null; status?: IssueStatus | null; actionName: string } & Undo & { now?: Date }) {
    const { after: previousID, before: nextID, actionName } = options;
    const status = options.status ?? null;
    const now = options.now ?? AppClock.now;
    const first = ids.length ? this.issue(ids[0]) : null;
    if (!first) return;
    const projectID = first.projectId;
    this.perform(actionName, options, (document) => {
      const movedSet = new Set(ids);
      const rankByID = new Map(document.issues.map((i) => [i.id, i.rank] as const));
      const previous = previousID !== null ? rankByID.get(previousID) ?? null : null;
      const next = nextID !== null ? rankByID.get(nextID) ?? null : null;
      let updates = new Map<UUID, number>();
      const values = Rank.values(ids.length, { between: previous, and: next });
      if (values) {
        updates = new Map(ids.map((id, i) => [id, values[i]]));
      } else {
        // Renumber the whole project, keeping the order, with the moved block in place.
        const order = document.issues.filter((i) => i.projectId === projectID && !movedSet.has(i.id))
          .sort((a, b) => a.rank - b.rank).map((i) => i.id);
        let insertAt: number;
        if (previousID !== null && order.includes(previousID)) insertAt = order.indexOf(previousID) + 1;
        else if (nextID !== null && order.includes(nextID)) insertAt = order.indexOf(nextID);
        else insertAt = order.length;
        order.splice(insertAt, 0, ...ids);
        const rebalanced = Rank.rebalanced(order.length);
        updates = new Map(order.map((id, i) => [id, rebalanced[i]]));
      }
      for (const issue of document.issues) {
        const rank = updates.get(issue.id);
        if (rank !== undefined) issue.rank = rank;
        if (status && movedSet.has(issue.id) && issue.status !== status) {
          issue.status = status;
          issue.completedAt = status === IssueStatus.done ? now : null;
          issue.updatedAt = now;
        }
      }
    });
  }

  /** `min(rank in project) − 1024` (§2.8). */
  moveIssueToTop(id: UUID, options: Undo) {
    const projectID = this.issue(id)?.projectId;
    if (!projectID) return;
    this.perform('Move to Top', options, (document) => {
      const others = document.issues.filter((i) => i.projectId === projectID && i.id !== id).map((i) => i.rank);
      const issue = document.issues.find((i) => i.id === id);
      if (!issue) return;
      if (others.length && issue.rank < Math.min(...others)) return;
      issue.rank = Rank.before(others);
    });
  }

  /** `max(rank in project) + 1024` (§2.8). */
  moveIssueToBottom(id: UUID, options: Undo) {
    const projectID = this.issue(id)?.projectId;
    if (!projectID) return;
    this.perform('Move to Bottom', options, (document) => {
      const others = document.issues.filter((i) => i.projectId === projectID && i.id !== id).map((i) => i.rank);
      const issue = document.issues.find((i) => i.id === id);
      if (!issue) return;
      if (others.length && issue.rank > Math.max(...others)) return;
      issue.rank = Rank.after(others);
    });
  }

  // MARK: - Page commands

  /** Appends a page as the last of its siblings. An empty title becomes "Untitled" (§2.4). */
  createPage(options: { in: UUID; parentID: UUID | null; title: string } & Undo & { now?: Date }): UUID {
    const { in: projectID, parentID, title } = options;
    const now = options.now ?? AppClock.now;
    const id = crypto.randomUUID();
    this.perform('New Page', options, (document) => {
      const siblings = document.pages.filter((p) => p.projectId === projectID && p.parentId === parentID).map((p) => p.sortIndex);
      document.pages.push(new Page({ id, projectId: projectID, parentId: parentID, title: Store.pageTitle(title), bodyMarkdown: '',
        sortIndex: Rank.after(siblings), createdAt: now, updatedAt: now, lastViewedAt: null }));
    });
    return id;
  }

  /** 1–120 characters after trimming; empty becomes "Untitled". */
  static pageTitle(raw: string): string {
    const trimmed = raw.trim();
    return trimmed.length === 0 ? 'Untitled' : [...trimmed].slice(0, 120).join('');
  }

  renamePage(id: UUID, options: { to: string } & Undo & { now?: Date }) {
    const now = options.now ?? AppClock.now;
    this.perform('Rename Page', options, (document) => {
      const page = document.pages.find((p) => p.id === id);
      if (!page) return;
      const title = Store.pageTitle(options.to);
      if (page.title === title) return;
      page.title = title;
      page.updatedAt = now;
    });
  }

  /** Saves the editor's text as one "Edit Page" step; bumps `updatedAt`. */
  updatePageBody(id: UUID, options: { to: string } & Undo & { now?: Date }) {
    const now = options.now ?? AppClock.now;
    this.perform('Edit Page', options, (document) => {
      const page = document.pages.find((p) => p.id === id);
      if (!page) return;
      const body = [...options.to].slice(0, 100_000).join('');
      if (page.bodyMarkdown === body) return;
      page.bodyMarkdown = body;
      page.updatedAt = now;
    });
  }

  /** Deletes the page and its whole subtree; undo restores them all (§2.7). */
  deletePage(id: UUID, options: Undo) {
    const ids = new Set([id, ...this.descendantPages(id).map((p) => p.id)]);
    this.perform(ids.size === 1 ? 'Delete Page' : 'Delete Pages', options, (document) => {
      document.pages = document.pages.filter((p) => !ids.has(p.id));
    });
  }

  /**
   * Whether `pageID` may move under `parentID`: same project, and not itself or one of its
   * descendants (no cycles, §2.4).
   */
  canMovePage(pageID: UUID, options: { toParent: UUID | null }): boolean {
    const page = this.page(pageID);
    if (!page) return false;
    const parentID = options.toParent;
    if (parentID === null) return true;
    const parent = this.page(parentID);
    if (!parent || parent.projectId !== page.projectId) return false;
    return parentID !== pageID && !this.descendantPages(pageID).some((p) => p.id === parentID);
  }

  /**
   * `movePage(_:toParent:before:)`: moves a page under `parentID`, before `nextSiblingID` (or last when `null`).
   * Siblings are renumbered in the same write if the gap gets too small. Doesn't bump `updatedAt` (§2.4).
   * `movePage(_:bySiblings:)`: Move Up / Move Down, swapping places with the neighbouring sibling.
   */
  movePage(id: UUID, options: ({ toParent: UUID | null; before?: UUID | null } | { bySiblings: number }) & Undo) {
    if ('bySiblings' in options) {
      const page = this.page(id);
      if (!page) return;
      const siblings = this.childPages(page.parentId, { inProject: page.projectId }).map((p) => p.id);
      const index = siblings.indexOf(id);
      const newIndex = index + options.bySiblings;
      if (index < 0 || newIndex < 0 || newIndex >= siblings.length) return;
      siblings.splice(index, 1);
      this.movePage(id, { toParent: page.parentId, before: newIndex < siblings.length ? siblings[newIndex] : null, undoManager: options.undoManager });
      return;
    }
    const parentID = options.toParent;
    const nextSiblingID = options.before ?? null;
    const projectID = this.page(id)?.projectId;
    if (!this.canMovePage(id, { toParent: parentID }) || !projectID) return;
    this.perform('Move Page', options, (document) => {
      const siblings = document.pages.filter((p) => p.projectId === projectID && p.parentId === parentID && p.id !== id)
        .sort((a, b) => a.sortIndex - b.sortIndex).map((p) => p.id);
      const found = nextSiblingID !== null ? siblings.indexOf(nextSiblingID) : -1;
      siblings.splice(found >= 0 ? found : siblings.length, 0, id);
      const values = new Map(document.pages.map((p) => [p.id, p.sortIndex] as const));
      const updates = Rank.place(id, { in: siblings, values });
      for (const page of document.pages) {
        if (page.id === id) page.parentId = parentID;
        const value = updates.get(page.id);
        if (value !== undefined) page.sortIndex = value;
      }
    });
  }

  // MARK: - Recent

  /** Set when Issue Detail appears. Not undoable, and doesn't bump `updatedAt`. */
  markIssueViewed(id: UUID, options: { now?: Date } = {}) {
    const now = options.now ?? AppClock.now;
    this.perform('View Issue', { undoManager: null }, (document) => {
      const issue = document.issues.find((i) => i.id === id);
      if (!issue) return;
      issue.lastViewedAt = now;
    });
  }

  /** Set when the Page screen appears in read mode. */
  markPageViewed(id: UUID, options: { now?: Date } = {}) {
    const now = options.now ?? AppClock.now;
    this.perform('View Page', { undoManager: null }, (document) => {
      const page = document.pages.find((p) => p.id === id);
      if (!page) return;
      page.lastViewedAt = now;
    });
  }

  removeFromRecent(item: RecentItem, options: Undo) {
    this.perform('Remove from Recent', options, (document) => {
      Store.clearViewed(new Set([item.id]), document);
    });
  }

  clearRecents(options: Undo) {
    const ids = new Set(this.recentItems().map((item) => item.id));
    this.perform('Clear Recents', options, (document) => {
      Store.clearViewed(ids, document);
    });
  }

  private static clearViewed(ids: Set<UUID>, document: StoreDocument) {
    for (const issue of document.issues) if (ids.has(issue.id)) issue.lastViewedAt = null;
    for (const page of document.pages) if (ids.has(page.id)) page.lastViewedAt = null;
  }

  // MARK: - People

  addPerson(options: { named: string } & Undo & { now?: Date }): UUID {
    const id = crypto.randomUUID();
    const now = options.now ?? AppClock.now;
    this.perform('Add Person', options, (document) => {
      document.people.push(new Person({ id, name: options.named, createdAt: now }));
    });
    return id;
  }

  renamePerson(id: UUID, options: { to: string } & Undo) {
    this.perform('Rename Person', options, (document) => {
      const person = document.people.find((p) => p.id === id);
      if (!person) return;
      person.name = options.to;
    });
  }

  /** Issues assigned to the person become Unassigned (§2.7). */
  deletePerson(id: UUID, options: Undo & { now?: Date }) {
    const now = options.now ?? AppClock.now;
    this.perform('Delete Person', options, (document) => {
      document.people = document.people.filter((p) => p.id !== id);
      for (const issue of document.issues) {
        if (issue.assigneeId !== id) continue;
        issue.assigneeId = null;
        issue.updatedAt = now;
      }
    });
  }

  // MARK: - Labels

  addLabel(options: { named: string } & Undo & { now?: Date }): UUID {
    const id = crypto.randomUUID();
    const now = options.now ?? AppClock.now;
    this.perform('New Label', options, (document) => {
      document.labels.push(new Label({ id, name: Label.normalizedName(options.named), createdAt: now }));
    });
    return id;
  }

  renameLabel(id: UUID, options: { to: string } & Undo) {
    this.perform('Rename Label', options, (document) => {
      const label = document.labels.find((l) => l.id === id);
      if (!label) return;
      label.name = Label.normalizedName(options.to);
    });
  }

  /** The label is removed from every issue (§2.7). */
  deleteLabel(id: UUID, options: Undo & { now?: Date }) {
    const now = options.now ?? AppClock.now;
    this.perform('Delete Label', options, (document) => {
      document.labels = document.labels.filter((l) => l.id !== id);
      for (const issue of document.issues) {
        if (!issue.labelIds.includes(id)) continue;
        issue.labelIds = issue.labelIds.filter((labelID) => labelID !== id);
        issue.updatedAt = now;
      }
    });
  }

  // MARK: - Data

  /** Adds the three sample projects again. Your own projects aren't changed (§4.7). */
  restoreSampleData(options: Undo & { now?: Date }) {
    this.perform('Restore Sample Data', options, (document) => {
      SeedData.add(document, options.now ?? AppClock.now);
    });
  }

  /** Deletes everything. Irreversible, so it clears the undo stack. */
  eraseAllData(options: Undo) {
    this.perform('Erase All Data', { undoManager: null }, (document) => {
      const seededAt = document.seededAt;
      document = new StoreDocument();
      document.seededAt = seededAt;
      return document;
    });
    options.undoManager?.removeAllActions();
  }

  /** The document as pretty-printed JSON (Export Data). */
  exportedJSON(): string {
    return Store.encode(this.document);
  }

  // MARK: - Persistence

  private scheduleSave() {
    if (this.storageKey === null) return;
    if (this.#pendingSave !== null) clearTimeout(this.#pendingSave);
    this.#pendingSave = setTimeout(() => this.save(), 500);
  }

  /** Writes any pending change now (scene entering the background). */
  flush() {
    if (this.#pendingSave === null) return;
    clearTimeout(this.#pendingSave);
    this.save();
  }

  private save() {
    this.#pendingSave = null;
    if (this.storageKey === null) return;
    try {
      // One setItem replaces the whole document at once: the write is atomic.
      storage()?.setItem(this.storageKey, Store.encode(this.document));
    } catch (error) {
      console.log(`[store] save failed: ${String(error)}`);
    }
  }

  /** Store.encoder: pretty-printed, sorted keys, ISO 8601 dates with fractional seconds. */
  static encode(document: StoreDocument): string {
    return JSON.stringify(sortedKeys(JSON.parse(JSON.stringify(document))), null, 2);
  }

  /** Store.decoder: null when the data isn't a store document. */
  static decode(json: string): StoreDocument | null {
    try { return StoreDocument.decode(JSON.parse(json)); } catch { return null; }
  }
}

/** The page's localStorage (Swift: the file system), or null where there is none. */
function storage(): Storage | null {
  try { return typeof localStorage === 'undefined' ? null : localStorage; } catch { return null; }
}

/** -[NSString localizedStandardCompare:]: Finder-style ordering (case-insensitive, numbers by value). */
function localizedStandardCompare(a: string, b: string): number {
  return a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' });
}

/** Sorted keys (JSONEncoder.OutputFormatting.sortedKeys); nil optionals are left out, as Codable does. */
function sortedKeys(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(sortedKeys);
  if (value && typeof value === 'object') {
    const object = value as Record<string, unknown>;
    return Object.fromEntries(Object.keys(object).sort().filter((k) => object[k] !== null).map((k) => [k, sortedKeys(object[k])]));
  }
  return value;
}
