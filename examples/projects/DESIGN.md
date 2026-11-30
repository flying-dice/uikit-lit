# Projects: Design Specification

- **Platform:** iOS 18.0+ and iPadOS 18.0+ (iPhone and iPad, all orientations, Split View, Slide Over and Stage Manager)
- **Visual language:** iOS 18 / iPadOS 18 (pre-iOS 26): standard bars and materials, the iPadOS 18 floating tab bar and tab sidebar
- **Data:** on-device only. No accounts, no server, no sync.
- **Status:** v1.0, ready to implement twice: native UIKit (programmatic, no storyboards) and a web reimplementation of UIKit components.
- **Display settings scope:** the native app follows Dynamic Type, Bold Text and Increase Contrast as UIKit does, including the accessibility-size layouts below. The web kit renders iOS at its default settings only (removed by decision, 2026-11-29/30): no Dynamic Type, Bold Text or Increase Contrast. Requirements about those settings apply to the native app only.

Projects is a project tracker and wiki in one app: issues on a board and a ranked backlog, plus a tree of markdown pages for each project. Think Jira and Confluence rebuilt as an Apple app: system containers, system lists, system menus and nothing custom unless a feature needs it.

### How to read this document

- `Monospace` marks UIKit API names, SF Symbol names and literal strings.
- **Compact** and **regular** mean the *horizontal* size class. iPad full screen is regular. iPad in Slide Over or a narrow Split View is compact. iPhone is compact, except Plus and Pro Max models in landscape, which report regular width. There the tab bar stays at the bottom (iPhone never shows the sidebar), and layouts driven by size class, such as the board, follow the regular rules.
- "Sheet" means a `UISheetPresentationController`-backed presentation. "Popover" means `.popover`, which adapts to a sheet in compact.
- Each screen in §4 follows the same template, so the two implementations can be checked against it line by line.
- Where the HIG allows several options, this spec picks one and gives the reason. Implement the choice as written. Deviations count as gaps.

### Contents

1. Principles and scope
2. Data model
3. Information architecture and navigation
4. Screen-by-screen spec
5. ASCII wireframes
6. System UX baseline checklist
7. Component inventory
8. Copy and iconography
9. Seed data
10. Build order and milestones

---

## 0. Parity build scope (frozen 2026-11-29)

This spec drives two builds that are compared row by row: UIKit and uikit-lit. For that comparison, the scope is
frozen at **milestones M0–M5 without their cut-line items, plus the core of M6**. Both builds follow this section where
it differs from the rest of the document. Status per API is tracked in [`CATALOG.md`](CATALOG.md).

**In scope**
- **M0–M5:** store and seed, shell and navigation, issues, board, pages, and search, minus every item marked
  *(cut line)*.
- **From M6:** key commands with the iPad ⌘ discoverability HUD; Dynamic Type up to AX5; dark mode and Increase
  Contrast; VoiceOver labels, values, headings, and the custom-action twin of every drag.

**Deferred on both platforms** (recorded as *deferred*, not as gaps)

| Deferred | Instead |
|---|---|
| Multiple windows, Open in New Window, `NSUserActivity` state restoration across launches | One window. Drafts live in memory only |
| Main menu (`UIMenuBuilder`) | Key commands on view controllers feed the ⌘ HUD |
| Focus groups, Full Keyboard Access audit, `UIFocusHaloEffect` | Default focus behaviour |
| `UIFindInteraction` (find and replace in pages) | — |
| Dragging into or out of other apps; spring loading; iPhone edge auto-paging while dragging | In-app drag and drop between and within lists and board columns |
| Tab customization (`customizationIdentifier`, pinning projects into the floating bar) | Projects stay in the sidebar group |
| `titleMenuProvider` + `renameDelegate`; iPad `.editor` style with centre undo | Rename Page through an alert with a text field |
| Formatting bar (`inputAccessoryView` / `inputAssistantItem`) | Plain markdown editing |
| `UIActivityViewController` (Share, Export Data) | Copy as Markdown to the pasteboard |
| Search tokens and suggestions; multi-item context menus; VoiceOver drag/drop descriptors | Scopes, recent searches; single-item context menus; custom actions |
| Haptics (`UIFeedbackGenerator`), pointer effects (`UIPointerInteraction`) | Swift keeps whatever the system gives for free; the web build has none |

**Parity rules** (from [`plan.md`](../../plan.md)): the web build mirrors the Swift build file for file. It uses only
kit APIs, and writes no CSS except where the Swift build has the same explicit layout or appearance call (§1.6).

## 1. Principles and scope

### 1.1 Principles

1. **System first.** Every screen is built from a stock container and a stock list. Custom code is allowed only for the three things listed in §1.6.
2. **One hierarchy at every size.** The same tab, group and navigation-stack hierarchy serves iPhone, iPad and every multitasking width. Size changes re-present that hierarchy and never rebuild it, so selection and drafts survive.
3. **Every drag has a twin.** Anything you can do by drag and drop, you can also do with a context menu, a VoiceOver custom action and, on iPad, a keyboard shortcut.
4. **Undo over confirm.** Reversible destructive actions (delete issue, delete page, archive project, move) happen at once and register with `UndoManager`. An alert or action sheet confirms only actions that can't be undone or that cascade unexpectedly.
5. **Local means honest.** No spinners, no pull to refresh, no sync badges and no "last updated" text. Every change saves at once. The UI says "On This Device" where storage comes up.
6. **Content is text.** Descriptions and pages are stored as markdown, edited as plain text and rendered with Dynamic Type text styles. There is no rich-text editor.
7. **Accessible by construction.** Every control has a VoiceOver label and every list row a meaningful value. All text scales from xSmall to AX5. Colour never carries meaning alone: each colour is paired with a symbol or text.

### 1.2 In the MVP

| Area | Included |
|---|---|
| Projects | List, create, edit (name, key, summary, icon, colour), reorder, archive, unarchive, delete permanently (only from Archived) |
| Issues | Types Task, Bug and Story. Title, markdown description, status, priority, optional assignee, labels, due date, created and updated timestamps, completed timestamp. Create, edit, delete, change status, rank |
| Board | One per project, three fixed columns. Drag and drop between and within columns. Menu, VoiceOver and keyboard alternatives |
| Backlog | Ranked list of To Do and In Progress issues. Drag to reorder, quick inline create, swipe actions, multi-select batch actions, filter menu |
| Pages | Markdown pages per project in a tree of pages and child pages. Read mode, edit mode, recent pages, move and reparent, share as `.md` |
| Search | Across issues and pages in all active projects. Scopes, project tokens, recent searches |
| Recent | Recently viewed issues and pages across projects |
| People | A simple local list of names, used for assignees |
| Labels | Global tags created inline, renamed and deleted in Settings |
| Settings | People, Labels, Archived Projects, Export Data (JSON), Restore Sample Data, Erase All Data |
| Platform | Undo and redo, keyboard shortcuts with the discoverability HUD, state restoration, multiple windows on iPad, Dynamic Type, dark mode, VoiceOver, Full Keyboard Access |

### 1.3 Deferred, explicitly out of the MVP

| Deferred | Why |
|---|---|
| Configurable workflows and custom statuses | Status stays a three-case enum, so the board has a fixed set of columns and drag rules stay trivial |
| Sprints | They add a time dimension, planning screens and a sprint report. A ranked backlog covers solo and small-team use |
| Epics and sub-tasks | They need parent links, progress roll-ups and another view. Labels cover grouping |
| Comments and activity history | No identities on a single device, so there is no one to talk to. The description holds notes. Comments would also need an "author" concept |
| Attachments and images in pages | They need file storage, thumbnails and a document picker. Markdown links to external URLs still work |
| Rich-text (WYSIWYG) editing, tables in markdown | Raw markdown with a formatting bar can be built in days. A table renderer can't |
| Toggling `- [ ]` checklists in the reader | Rendered read-only in the MVP. Toggle it by editing the text |
| Moving issues between projects | Changes the issue key, which needs redirect rules |
| Cross-project smart lists (Due Soon, Assigned to…) | Search plus the project home "Due Soon" section covers it for now |
| Import, iCloud, sharing, widgets, Shortcuts and App Intents, Spotlight indexing, notifications | Outside "local-only MVP". Export is included as a safety valve |
| Mac Catalyst and visionOS | Not targets. Nothing here blocks them |

### 1.4 Key design decisions

| # | Decision | Rationale |
|---|---|---|
| D1 | Root is `UITabBarController` with the iOS 18 `tabs` API and `mode = .tabSidebar`, on every device | One container gives the iPad sidebar, the iPadOS 18 floating tab bar and the iPhone bottom tab bar, and keeps the selected tab across size changes. |
| D2 | Each project is a `UITab` inside a `UITabGroup` named "Projects" | The sidebar lists projects the way Music lists playlists. Users can pin favourite projects into the floating tab bar through tab customization. |
| D3 | No `UISplitViewController` | The tab sidebar already is the primary column. Project screens live in the group's managing navigation stack, which gets pushed in compact, and split views can't be pushed. Wide screens use readable-width layouts instead. |
| D4 | Hub-and-spoke inside a project: Project Home → Board, Backlog or Pages | The same flow on iPhone and iPad. Back and swipe-back work everywhere. Simple to restore. |
| D5 | Fixed workflow: To Do, In Progress, Done | Deterministic board. It covers most real use. |
| D6 | No sprints, no epics, no comments | Lean MVP (see §1.3). |
| D7 | One global `rank` per project, shared by the backlog and every board column | This is Jira's model. Reorder in one place and the order holds everywhere. A drag computes a midpoint between neighbours. |
| D8 | Status changes from a menu keep rank. Status changes by drag set rank from the drop position | Predictable. The non-drag path never reshuffles the backlog. |
| D9 | Labels are global tags shown as `#name` text | Follows the Reminders tag pattern. No custom chips, no colours to manage. |
| D10 | Priority is None, Low, Medium or High, shown as `exclamationmark`, `exclamationmark.2` and `exclamationmark.3` | Reminders vocabulary that iOS users already read. "None" keeps rows quiet. |
| D11 | Issue Detail is a read view whose fields are pop-up menus that change at once. The full editor is a sheet | Quick triage without a modal. Text editing gets an explicit Cancel or Done. |
| D12 | Issue Detail is pushed in every context, never shown as a sheet | One presentation to build and restore. Context-menu previews give a quick look from the board. |
| D13 | Pages edit in place with `editButtonItem` (Edit → Done, with Cancel) | The Contacts and Notes pattern. Satisfies "read view and edit view" without a second screen. |
| D14 | The page title lives in the navigation bar, with `titleMenuProvider` and `renameDelegate`. iPad uses `navigationItem.style = .editor` | The iPadOS 16+ document pattern (Pages, Freeform, Files). Renaming happens in place. |
| D15 | The board is a compositional layout whose items are column cells. Each column hosts its own vertical collection view. iPhone pages through columns with orthogonal paging | The one custom layout. Columns scroll on their own. Stock drag and drop works between collection views. |
| D16 | No pull to refresh anywhere | There's nothing remote to refresh. A fake refresh is an anti-pattern under the HIG. |
| D17 | The app tint is `systemBlue`. Project colours appear only on icons, tiles and the progress bar | Keeps controls readable: a yellow tint fails contrast on buttons. |
| D18 | Settings is a sidebar-only tab on iPad (`.sidebarOnly`) and a sheet in compact | Reachable at every width without a fourth bottom tab. |
| D19 | Persistence is one JSON document in Application Support, written atomically | Tiny data set, trivial to mirror in the web kit (IndexedDB), easy to export. |
| D20 | Seed data uses relative dates, computed at first launch | The sample always looks current: due "in 3 days", updated "2 hours ago". |

### 1.5 Targets

- **Devices:** iPhone SE (3rd generation, 375 pt wide) up to iPad Pro 13", portrait and landscape, every multitasking size.
- **Text:** every label uses a text style with `adjustsFontForContentSizeCategory = true`, from xSmall to AX5.
- **Appearance:** light, dark, Increase Contrast, Reduce Transparency, Reduce Motion, Bold Text and Button Shapes all handled by semantic colours and system components.
- **Input:** touch, Apple Pencil (as touch), hardware keyboard, trackpad or mouse pointer, Full Keyboard Access, VoiceOver, Voice Control (visible labels match accessibility labels) and Switch Control (through custom actions).
- **Locale:** English copy, every string localizable, leading and trailing layout so it works right-to-left. Dates use `Date.FormatStyle` and `RelativeDateTimeFormatter`.

### 1.6 Where custom code is allowed (exhaustive)

1. **Board layout:** a compositional layout of column cells, each hosting a vertical `UICollectionView`. Also edge auto-paging while dragging on iPhone.
2. **Issue card content:** a custom `UIContentConfiguration` built only from `UILabel`, `UIImageView` and `UIStackView`.
3. **Small rendered images:** the project icon tile (a rounded square in the project colour with a white SF Symbol) and the initials avatar (a circle with initials). Both are drawn once with `UIGraphicsImageRenderer` and passed to `UIListContentConfiguration.image`.
4. **Markdown → `NSAttributedString` renderer:** a block parser mapping markdown to system text styles. It isn't a view, it feeds `UITextView`.

Everything else is stock UIKit configuration.

---

## 2. Data model

### 2.1 Entities and relationships

```
                    ┌────────────┐
                    │  Person    │
                    └─────▲──────┘
                          │ 0..1 assignee
┌───────────┐ 1     * ┌───┴────────┐ *     * ┌──────────┐
│  Project  │────────▶│   Issue    │────────▶│  Label   │  (global tags)
└─────┬─────┘         └────────────┘         └──────────┘
      │ 1
      │      *  ┌────────────┐
      └────────▶│   Page     │──┐ parentId (0..1), forms a tree per project
                └────────────┘◀─┘
```

All IDs are UUID strings. All timestamps are ISO 8601 UTC instants. Date-only values (`dueDate`) are `yyyy-MM-dd` strings, read in the user's current calendar and time zone.

### 2.2 Project

| Field | Type | Rules |
|---|---|---|
| `id` | UUID | |
| `name` | String | 1–50 characters after trimming. Not unique. |
| `key` | String | `^[A-Z][A-Z0-9]{1,4}$` (2–5 characters). Unique across all projects, archived ones included. Auto-suggested from the name ("Website Relaunch" → `WR`, "Mobile" → `MOB`). Editable. Issue keys are derived, so editing the key relabels every issue at once. |
| `summary` | String | 0–200 characters, single paragraph, optional. |
| `symbolName` | String | One of the 24 curated SF Symbols in §8.4. |
| `color` | Enum | One of 12 system colours in §8.5 (`blue`, `green`, …). Stored as a name, resolved to `UIColor.systemBlue` and so on. |
| `sortIndex` | Double | Order in the Projects list and sidebar. See §2.8. |
| `nextIssueNumber` | Int | Starts at 1. Incremented on each issue create, never decremented or reused. |
| `isArchived` | Bool | Archived projects are hidden from the sidebar, the Projects list, Search and Recent. |
| `archivedAt` | Date? | |
| `createdAt`, `updatedAt` | Date | |

### 2.3 Issue

| Field | Type | Rules |
|---|---|---|
| `id` | UUID | |
| `projectId` | UUID | Required. Immutable in the MVP. |
| `number` | Int | Taken from `project.nextIssueNumber` at creation. Displayed key = `"\(project.key)-\(number)"`, e.g. `MOB-12`. |
| `type` | Enum | `task` (default), `bug`, `story`. |
| `title` | String | 1–200 characters after trimming, single line (newlines are stripped on paste). |
| `descriptionMarkdown` | String | 0–20,000 characters. Markdown subset in §4.14.4. |
| `status` | Enum | `todo` (default), `inProgress`, `done`. |
| `priority` | Enum | `none` (default), `low`, `medium`, `high`. |
| `assigneeId` | UUID? | A Person, or nil for Unassigned. |
| `labelIds` | [UUID] | 0–10, unique, displayed alphabetically. |
| `dueDate` | Date-only? | Overdue = `dueDate < today && status != done`. |
| `rank` | Double | Project-wide order. See §2.8. |
| `createdAt` | Date | Set once. |
| `updatedAt` | Date | Bumped on any field change *except* `rank` and `lastViewedAt`. |
| `completedAt` | Date? | Set when status becomes `done`, cleared when it leaves `done`. |
| `lastViewedAt` | Date? | Set when Issue Detail appears. Drives Recent. |

### 2.4 Page

| Field | Type | Rules |
|---|---|---|
| `id` | UUID | |
| `projectId` | UUID | Required. |
| `parentId` | UUID? | nil = top-level page. Must belong to the same project and must not be the page itself or one of its descendants (no cycles). |
| `title` | String | 1–120 characters after trimming. If saved empty it becomes `Untitled`. Not unique. |
| `bodyMarkdown` | String | 0–100,000 characters. |
| `sortIndex` | Double | Order among siblings. See §2.8. |
| `createdAt`, `updatedAt` | Date | `updatedAt` is bumped on title or body change, not on move or reorder. |
| `lastViewedAt` | Date? | Set when the Page screen appears in read mode. |

Depth is unlimited in data. The UI indents up to 6 levels, then stops indenting further (rows still show).

### 2.5 Person

| Field | Type | Rules |
|---|---|---|
| `id` | UUID | |
| `name` | String | 1–60 characters. Not unique. |
| `createdAt` | Date | |

Initials are derived: the first letter of the first two words, uppercased ("Ana Silva" → `AS`, "Dev" → `D`). There is no "me". Ordering is by `name`, using `localizedStandardCompare`.

### 2.6 Label

| Field | Type | Rules |
|---|---|---|
| `id` | UUID | |
| `name` | String | 1–30 characters. Lowercased on save. Spaces become `-`, and a leading `#` is stripped. Unique, compared case- and diacritic-insensitively. |
| `createdAt` | Date | |

Displayed as `#name`. Ordering is alphabetical.

### 2.7 Store and integrity

- **Document:** `{ schemaVersion: 1, projects: [], issues: [], pages: [], people: [], labels: [], seededAt }` stored as `Application Support/Projects/store.json`. Writes are atomic and debounced by 0.5 s, and flushed when the scene enters the background. The web build stores the same JSON shape in IndexedDB.
- **Change propagation:** the store posts one change notification carrying the changed IDs. Every visible screen applies a diffable snapshot from it, including screens in other windows on iPad. No screen polls.
- **Cascades:**
  - Delete Issue → it is removed from Recent. Undo restores it with the same `id`, `number` and `rank`.
  - Delete Page → its whole subtree is deleted (the confirmation states the count when it has children). Undo restores the subtree.
  - Archive Project → the project is hidden everywhere; its data is kept. Unarchive restores it to its old `sortIndex`.
  - Delete Project (only from Archived) → its issues and pages are deleted too. Irreversible, so it is confirmed.
  - Delete Person → issues assigned to them become Unassigned (the confirmation states the count).
  - Delete Label → it is removed from every issue.
- **Search:** an in-memory scan with no index (the data set is expected to stay under about 5,000 items).

### 2.8 Ordering rules

| List | Order | How it changes |
|---|---|---|
| Projects list and sidebar | `sortIndex` ascending | Drag in the Projects list, or reorder in sidebar edit mode (the tab group allows reordering). Both write `sortIndex`. A new project goes to the end. |
| Backlog | `rank` ascending, `status ∈ {todo, inProgress}` | Drag, Move to Top, Move to Bottom, ⌥⌘↑ and ⌥⌘↓. |
| Board column *s* | `rank` ascending, `status == s` | A drag within or between columns sets `rank` and `status`. Move Up and Move Down swap with the visible neighbour. |
| Page siblings | `sortIndex` ascending | Drag, Move Up, Move Down, and Move… (appends as the last child of the destination). |
| Recent | `lastViewedAt` descending, at most 50 | Opening an item. Remove and Clear Recents set `lastViewedAt = nil`. |
| Labels, People | name ascending | — |
| Search results | relevance tier, then `updatedAt` descending | See §4.16. |

**Rank arithmetic (applies to both `rank` and `sortIndex`):**

- **Insert between neighbours** `a` and `b` in the *destination list as displayed*: `(a + b) / 2`.
- **Insert at the top:** `first − 1024`. **At the bottom:** `last + 1024`. **Into an empty list:** `0`.
- **New issue** from any entry point: `max(rank in project) + 1024`, so it lands at the bottom of the backlog and of its column.
- **Move to Top:** `min(rank in project) − 1024`. **Move to Bottom:** `max + 1024`.
- **Rebalance:** if a gap falls below `1e-9`, renumber every issue in the project (or every sibling) to `index × 1024`, keeping the order, in one write. This never registers its own undo step.
- **Filtered lists** compute neighbours from *visible* rows only. Reordering is still allowed while a filter is on.

### 2.9 Per-device UI state (outside the store)

Kept in `UserDefaults` per scene, or in the scene's `NSUserActivity` (§3.5): selected tab, navigation path, sidebar visibility, tab customization (handled by the system through `customizationIdentifier`), page-tree expansion state per project, Backlog and Board filters per project, recent search strings (at most 8), the last board column viewed on iPhone per project, and unsaved editor drafts.

---

## 3. Information architecture and navigation

### 3.1 One hierarchy for every size

Every scene's root is a single `UITabBarController` using the iOS 18 `tabs` API:

```
UITabBarController   mode = .tabSidebar   customizationIdentifier = "projects.tabs"
│
├─ UITabGroup  "Projects"      id "projects"   image square.stack.3d.up   placement .fixed
│   viewController             = ProjectsListViewController           (the group's root)
│   managingNavigationController = ProjectsNavigationController       (prefersLargeTitles = true)
│   allowsReordering = true    sidebarActions = [ UIAction "New Project" (plus) ]
│   ├─ UITab "Mobile App"        id "project.<uuid>"  image iphone  subtitle "MOB"
│   │     placement .optional    badgeValue = overdue count or nil  → ProjectHomeViewController
│   ├─ UITab "Website Relaunch"  id "project.<uuid>"  image globe   subtitle "WEB"   …
│   └─ UITab "Home Renovation"   id "project.<uuid>"  image house   subtitle "HOME"  …
│
├─ UITab       "Recent"        id "recent"     image clock               placement .default
│   → UINavigationController(RecentViewController)
│
├─ UISearchTab "Search"        id "search"     (system magnifyingglass)  placement .pinned
│   → UINavigationController(SearchViewController)
│
└─ UITab       "Settings"      id "settings"   image gearshape           placement .sidebarOnly
    → UINavigationController(SettingsViewController)
```

- Project tabs are rebuilt from the store whenever projects change: create, rename, change icon, archive, reorder. The app sets `tabs` (or the group's `children`) again with **stable identifiers**, so the selection and the user's customization survive.
- Each project tab's view controller is a plain `ProjectHomeViewController`, never a navigation controller. The group's managing navigation controller hosts it, so further pushes (Board, Issue Detail and so on) go onto that one stack.
- Choosing a different project resets the content stack to that project's Project Home. This is the system behaviour for managed groups, and the spec accepts it: Project Home is one tap from everything.

### 3.2 iPhone (compact)

**Bottom tab bar** (standard iOS 18 bar with material background): **Projects** `square.stack.3d.up` · **Recent** `clock` · **Search** `magnifyingglass`. The Settings tab is sidebar-only, so it doesn't appear. Settings opens as a sheet from the Projects list menu or with ⌘, (§4.7).

```
Projects tab (managing nav)                Recent tab              Search tab
───────────────────────────                ──────────              ──────────
Projects List  (large title, root)         Recent (large)          Search (large, search bar)
 └▶ Project Home (large)                    └▶ Issue Detail         └▶ Issue Detail
     ├▶ Board (inline)                      └▶ Page                 └▶ Page
     │   └▶ Issue Detail (inline)
     ├▶ Backlog (large)
     │   └▶ Issue Detail
     └▶ Pages (large)
         └▶ Page (inline, read/edit) ──▶ child Page ▶ …

Modal layer (any tab): Issue Editor · Project Editor · Settings · Labels Picker ·
                       Move Page · alerts and action sheets · share sheet
```

- Tapping a project row in the Projects list selects that project's `UITab`. The managing navigation controller then pushes Project Home with the standard push animation, and the back button reads "Projects".
- Tapping the selected tab's item again pops to the root and then scrolls to top (stock `UITabBarController` behaviour).
- An issue key in markdown (e.g. `MOB-4`), a search result or a recent item pushes its destination onto the **current** tab's stack, even when it belongs to another project. The app never switches tabs behind the user's back.
- The interactive swipe-back (edge pan) works on every pushed screen. It is turned off only in Page edit mode, where the back button is hidden too (see §4.14).

### 3.3 iPad (regular)

The same hierarchy is shown two ways, and the user switches between them with the system sidebar button or ⌃⌘S:

**A. Sidebar visible** (default on first launch, then remembered per scene)

| Column | Shows |
|---|---|
| **Sidebar** (system tab sidebar, system width) | Search · Recent · section **Projects**: one row per project (symbol tinted with the project colour, name, `subtitle` = key, overdue badge) · **+ New Project** (sidebar action) · Settings. Edit mode (system) lets users reorder projects and customize the tab bar. |
| **Content** | The selected tab's navigation stack. For a project: Project Home is the **root** (no "Projects" back button, because the sidebar is the list) → Board / Backlog / Pages → Issue Detail / Page. Lists use readable-width insets. The board uses the full width. |

**B. Sidebar hidden: floating tab bar.** The iPadOS 18 floating tab bar sits at the top centre, over the content, with a material background: **Projects · Recent · Search**, plus any project tabs the user dragged in while customizing. Choosing Projects shows the Projects list as root with the selected project pushed on top, so the back button reads "Projects".

Sidebar behaviours:
- **Context menu on a project row** (supplied through the sidebar delegate's context-menu hook): Edit Project…, Archive Project, Open in New Window.
- **Project rows** are customized through the sidebar delegate's item-update hook: the default `UIListContentConfiguration` gets `imageProperties.tintColor = project colour`. The badge is the tab's `badgeValue`.
- **Pinning a project** into the floating tab bar happens in the system customization mode: project tabs are `.optional`.
- **Settings selected while the sidebar is visible** shows SettingsViewController in the content area, with no Done button.

### 3.4 Size-class changes (Split View, Slide Over, Stage Manager, rotation)

`UITabBarController` performs the container change. The app's job is to keep its own state stable across it.

| Transition | Container | What the app keeps or does |
|---|---|---|
| Regular (sidebar) → compact | The sidebar disappears and the bottom tab bar appears. A selected project tab maps to the Projects bar item. | The managing stack gains the Projects list as its root: `[Home, Board, Detail]` becomes `[List, Home, Board, Detail]`. **The same view controller instances stay on screen**, so scroll positions, selection and first responder are untouched. |
| Regular (floating bar) → compact | The bar moves to the bottom. | Nothing changes in the stack. |
| Compact → regular | The bottom bar becomes the floating bar or sidebar, restoring the last `sidebar.isHidden` for this scene. | If the sidebar is visible, the Projects list root is dropped from the stack. |
| Settings selected, then compact | Settings is sidebar-only. | The app selects the previously selected tab (or Projects) and presents nothing. Settings stays reachable from the menu. |
| Board, any width change | — | The board re-lays out (§4.9): side by side ↔ paging. It keeps an **anchor column**: the column holding the focused or selected card, else the leftmost visible column. |
| Popover open | Popovers adapt to sheets in compact. | The Labels Picker uses its adaptive sheet with `[.medium(), .large()]`. The Pages Tree popover adapts the same way. |
| Form sheet open | Form sheets become page sheets in compact (system). | The editor keeps its text, selection and dirty state, because it's the same instance. |
| Context or edit menu open | Dismissed (system). | — |
| Backlog in multi-select | — | The selection is preserved, and the edit toolbar stays visible. |
| iPhone rotation | — | Board column width is recomputed: landscape shows about 2.3 columns. |

### 3.5 State restoration and windows

- **Per scene:** `stateRestorationActivity(for:)` returns an `NSUserActivity` of type `projects.scene-state` with this `userInfo`:

```json
{
  "tab": "project.<uuid>",            // or "recent" | "search" | "settings"
  "sidebarHidden": false,
  "path": [ {"screen": "board"}, {"screen": "issue", "id": "<uuid>"} ],
  "boardColumn": "inProgress",
  "search": { "query": "offline", "scope": "issues", "projectTokens": ["<uuid>"] },
  "draft": { "kind": "issue", "id": "<uuid>|new", "projectId": "<uuid>",
             "fields": { "title": "…", "descriptionMarkdown": "…" } }
}
```

- **Restore** happens in `scene(_:willConnectTo:options:)` from `session.stateRestorationActivity`. If an ID in the path no longer exists, the path is cut off just before it. A restored draft re-presents its editor sheet with the dirty state set.
- **Not restored:** list scroll offsets (only the board column is), and open menus and popovers.
- **Multiple windows (iPad):** `UIApplicationSupportsMultipleScenes = YES`. The **Open in New Window** context-menu item calls `UIApplication.shared.activateSceneSession(for:)` with an activity of type `projects.open-item` `{kind, id}`. The new scene selects the item's project tab and pushes `[section, item]`. Each scene has its own tab and navigation state. All scenes share the store and refresh live.
- **Window title:** `windowScene.title` mirrors the top screen ("MOB-4 Offline map downloads", "Architecture", "Backlog: Mobile App") for the app switcher and Stage Manager.
- **Internal links:** `projects://issue/MOB-4` and `projects://page/<uuid>` are used for markdown links and activities. No URL scheme is registered externally in the MVP.

### 3.6 Navigation rules

- If the screen on show is deleted (from another window, or from its own menu), it pops itself. Undo restores the data, but the screen isn't pushed again.
- Archiving the selected project selects the next project tab, or the Projects list if there is none.
- Opening the same issue twice on one stack is allowed (A → linked B → A). The app does no deduplication, matching how Safari treats repeated links.
- Every modal editor sets `isModalInPresentation = true` once it is dirty. A swipe-down then calls `presentationControllerDidAttemptToDismiss(_:)`, which shows an action sheet with **Discard Changes** and **Keep Editing** (§4.11).

---

## 4. Screen-by-screen spec

Every screen below uses the same headings: **Purpose · Container and tree · Navigation bar · Toolbar · List and cells · Swipe actions · Context menu · Empty state · Interactions · Presentation · Dark mode and Dynamic Type.** "—" means the item doesn't apply. Shared building blocks are defined once in §4.1 and referenced by name.

### 4.1 Shared conventions

#### 4.1.1 List baseline (every list screen)

- `UICollectionView` + `UICollectionViewCompositionalLayout`, using `UICollectionLayoutListConfiguration` through `NSCollectionLayoutSection.list(using:layoutEnvironment:)` in a section provider, so sections can differ.
- `UICollectionViewDiffableDataSource` keyed by entity IDs, with cell and supplementary *registrations*. Store changes apply snapshots, and field-only changes use `reconfigureItems`. Animate only when the view is in a window.
- **Insets:** inset-grouped screens set `contentInsetsReference = .readableContent`, so iPad keeps a comfortable measure. Plain lists (Backlog, Search) stay full width.
- **Tap to navigate** goes through `collectionView(_:performPrimaryActionForItemAt:)`, so rows push without keeping a selection. Selection is used only for multi-select in edit mode.
- **Keyboard focus (iPad):** `allowsFocus = true`, `selectionFollowsFocus = false`, `remembersLastFocusedIndexPath = true`. Arrow keys move focus. Return or Space triggers the primary action. Tab moves between focus groups: sidebar, then content, then toolbar.
- **Section headers** use `headerMode = .supplementary` with `UIListContentConfiguration.groupedHeader()` (`.header()` on the iOS 18 SDK). Footers use `.groupedFooter()` text.
- **Backgrounds:** `systemGroupedBackground` for inset-grouped screens, `systemBackground` for plain ones. Cells use the default list background configuration.

#### 4.1.2 IssueRow (one cell spec, reused by Project Home, Backlog, Recent and Search)

`UICollectionViewListCell` with `UIListContentConfiguration.subtitleCell()`:

| Part | Spec |
|---|---|
| `image` | Type symbol: `checkmark.square.fill` (Task, `systemBlue`), `ladybug.fill` (Bug, `systemRed`) or `bookmark.fill` (Story, `systemGreen`). `preferredSymbolConfiguration = .init(textStyle: .body)`. |
| `text` | Title, `.body`, `label`, `numberOfLines = 2` (0 at accessibility sizes). Done issues use `secondaryLabel`. |
| `secondaryText` | An attributed run joined with " · ": **key** (monospaced digits) · **status** (Recent and Search always. Backlog only when In Progress, tinted `systemBlue`) · **due** ("Due Today", "Due Fri", "Due 12 Dec". `systemRed` + `calendar.badge.exclamationmark` attachment if overdue, `systemOrange` if today or tomorrow) · **labels** (`#ios #ipad`). `.subheadline`, `secondaryLabel`, 1 line (2 at accessibility sizes). |
| Accessories, in trailing order | `.customView` priority symbol (hidden for None) · `.customView` initials avatar (hidden when unassigned) · `.disclosureIndicator(displayed: .whenNotEditing)`. The Backlog adds `.reorder(displayed: .whenEditing)` and a leading `.multiselect(displayed: .whenEditing)`. |
| Accessibility | **Label:** "MOB-4, Story, Offline map downloads for saved trails". **Value:** "In Progress, High priority, assigned to Ana Silva, due 12 December, labels: performance". **Custom actions** (`UIAccessibilityCustomAction`): Start / Mark Done / Reopen, Move to Top and Move to Bottom (Backlog only), Edit, Delete. |

**PageRow** uses `UIListContentConfiguration.cell()`. In Search and Recent it uses `.subtitleCell()` instead, with secondary text "Mobile App › Architecture · Updated 2 days ago". `image` is `doc.text` tinted with the project colour. Accessories: `.outlineDisclosure` in the tree, `.disclosureIndicator` elsewhere.

**Project tile:** a rounded square with continuous corners, radius 22.5% of its size, filled with the project's colour, carrying a white semibold SF Symbol at 60% of the tile. Base size is 29 pt in lists, scaled with `UIFontMetrics(forTextStyle: .body)` and capped at 44 pt. The editor preview is 72 pt. It is rendered by `UIGraphicsImageRenderer`, cached per (symbol, colour, size, trait collection), and re-rendered when appearance changes.

**Initials avatar:** a 22 pt circle (scaled by `.footnote` metrics) filled with `tertiarySystemFill`, carrying initials in `.caption2` semibold `label`. Its accessibility label is the person's name.

#### 4.1.3 Issue menu and issue swipe actions (shared)

One builder returns the `UIMenu` used by row and card context menus and by the *Issue* main-menu group. The Issue Detail `ellipsis.circle` button uses a subset of it (§4.10):

```
Open                                  arrow.right.circle      (context menus only)
───────────────────────────────────── (inline)
Status   ▸  ○ To Do  ◐ In Progress  ✓ Done          .singleSelection, current = .on
Priority ▸  None · Low · Medium · High              .singleSelection, symbols per §8.3
Assignee ▸  Unassigned · Ana Silva · … · ─ · Manage People…   UIDeferredMenuElement.uncached
───────────────────────────────────── (inline, Backlog and Board only)
Move to Top                           arrow.up.to.line
Move to Bottom                        arrow.down.to.line
─────────────────────────────────────
Edit…                                 pencil
Copy Issue ID                         doc.on.doc      → UIPasteboard "MOB-4"
Share…                                square.and.arrow.up → UIActivityViewController (markdown text)
Open in New Window                    macwindow.badge.plus   (iPad, multi-scene only)
─────────────────────────────────────
Delete Issue                          trash           .destructive (immediate, undoable)
```

- **Context-menu preview** (`UIContextMenuConfiguration.previewProvider`) is an `IssuePreviewViewController` showing: key and type in `.footnote` · title in `.title3` semibold · a status, priority and assignee line · the first six lines of rendered description. Width is 340 pt (iPhone: screen width minus 32), height fits up to 440 pt. Tapping the preview commits through `collectionView(_:willPerformPreviewActionForMenuWith:animator:)`, which pushes Issue Detail in `animator.addCompletion`.
- **Leading swipe** (`performsFirstActionWithFullSwipe = true`) advances status: To Do shows **Start** (`play.fill`, `systemBlue`), In Progress shows **Done** (`checkmark`, `systemGreen`), Done shows **Reopen** (`arrow.uturn.backward`, `systemGray`, sets To Do).
- **Trailing swipe:** **Delete** (`trash`, `.destructive`, full swipe deletes) and, in the Backlog only, **Top** (`arrow.up.to.line`, `systemIndigo`).
- **Feedback:** moving an issue to Done by any route plays `UINotificationFeedbackGenerator` `.success` and posts the VoiceOver announcement "MOB-4 moved to Done".

#### 4.1.4 Empty states

View controllers set `contentUnavailableConfiguration` in `updateContentUnavailableConfiguration(using:)`, and call `setNeedsUpdateContentUnavailableConfiguration()` after every snapshot. The base is `UIContentUnavailableConfiguration.empty()` with `image` (SF Symbol), `text`, `secondaryText` and, where there's an obvious next step, a `button` (`UIButton.Configuration.filled()`). Search uses `UIContentUnavailableConfiguration.search()`. Views smaller than a screen, such as board columns, use `UIContentUnavailableView` as the collection view's `backgroundView`.

#### 4.1.5 Presentation defaults

| Kind | iPhone (compact) | iPad (regular) | Details |
|---|---|---|---|
| **Editor** (Issue Editor, Project Editor) | `.pageSheet`, `detents = [.large()]` | `.formSheet` (system size) | A `UINavigationController` root. Cancel leading, Add or Done trailing (`style = .done`, disabled until valid). Dirty → `isModalInPresentation = true` → `presentationControllerDidAttemptToDismiss` → action sheet: **Discard Changes** (destructive) / **Keep Editing** (cancel). ⌘↩ saves. Esc cancels (asking first if dirty). |
| **Picker** (Labels, Move Page, Pages Tree) | `.pageSheet`, `[.medium(), .large()]`, `prefersGrabberVisible`, `prefersScrollingExpandsWhenScrolledToEdge = true` | `.popover` anchored with `sourceItem` or `sourceView`, `preferredContentSize = 340 × 480`. Its `adaptiveSheetPresentationController` gets the same detents for compact. | Tapping outside dismisses. Selections apply live. |
| **Settings** | `.pageSheet`, `[.large()]`, Done trailing | A sidebar tab (no Done). From the floating-bar mode or ⌘,: `.formSheet` | §4.7 |
| **Text input** (New Page, Add Person, Rename) | `UIAlertController(.alert)` with one text field | same | The primary action is disabled while the field is empty. Return triggers it (`preferredAction`). |
| **Irreversible confirm** | `.alert` | `.alert` | The destructive button names the action ("Erase", "Delete"). Cancel is the `.cancel` style. |
| **Discard / delete-with-children confirm** | `.actionSheet` | `.actionSheet` as a popover from the triggering item (`sourceItem`) | |
| **Share** | `UIActivityViewController` | popover from the source item | Text, or a `.md` / `.json` file URL in tmp. |

#### 4.1.6 Type and colour roles

| Role | Text style | Colour |
|---|---|---|
| Large and inline nav titles | system | `label` |
| Row title | `.body` | `label` |
| Row secondary, metadata | `.subheadline` / `.footnote` | `secondaryLabel` |
| Issue key | the row's style with monospaced digits | `secondaryLabel` |
| Issue Detail title | `.title2`, semibold | `label` |
| Card title | `.subheadline`, semibold | `label` |
| Card key and footer | `.caption1` | `secondaryLabel` |
| Markdown H1 / H2 / H3 | `.title1` bold / `.title2` bold / `.title3` semibold | `label` |
| Markdown body | `.body` | `label` |
| Markdown code | `monospacedSystemFont` scaled by `UIFontMetrics(forTextStyle: .body)` | `label` on `tertiarySystemFill` |
| Markdown quote | `.body` italic, 12 pt head indent, leading bar via paragraph style | `secondaryLabel` |

All colours are semantic or system colours, so dark mode and Increase Contrast come free. The app tint is `systemBlue`.

#### 4.1.7 Undo

Every store mutation goes through a command API that registers its inverse on the responder chain's `undoManager` (per window scene, `levelsOfUndo = 50`) and sets an action name: "Change Status", "Move Issue", "Reorder", "Delete Issue", "Delete Page", "Move Page", "Archive Project", "Edit Issue", "Edit Page", "Clear Recents". These surface through:

- **Shake to Undo:** the system alert reads "Undo Move Issue".
- **iPad:** ⌘Z and ⇧⌘Z, and the keyboard shortcut bar.
- **Three-finger gestures:** swipe left to undo, swipe right to redo, and tap for the edit HUD.

Inside an open editor, `UITextView` keeps its own text undo stack. Saving collapses the whole edit into a single store-level step.

### 4.2 Root: tab bar controller, sidebar and main menu

- **Purpose:** top-level navigation and global commands.
- **Container and tree:** see §3.1. The tab bar and sidebar appearance is system default. No custom `UITabBarAppearance`.
- **Sidebar footer:** a sidebar footer content configuration showing `UIListContentConfiguration.cell()` with image `iphone` or `ipad`, text "On This Device" and secondary text "3 projects". If the SDK offers no footer slot, omit it.
- **Badges:** a project tab's `badgeValue` is its overdue count. It appears in the sidebar and, when pinned, in the floating tab bar.
- **Main menu** (`buildMenu(with:)` in the app delegate) is shown by the iPad discoverability HUD when the user holds ⌘. Every command is a `UIKeyCommand`/`UICommand` routed through the responder chain and validated per screen.

| Menu | Command | Keys | Enabled when |
|---|---|---|---|
| App | Settings… | ⌘, | always |
| File | New Issue | ⌘N | in a project, or anywhere (the editor then asks for a project) |
| | New Page | ⇧⌘N | in a project |
| | New Project | ⌃⌘N | always |
| Edit | Undo / Redo / Cut / Copy / Paste / Select All | system | system |
| | Edit… | ⌘E | an issue, page or project is shown or focused |
| | Delete | ⌘⌫ | an issue or page is shown or focused |
| View | Project Home / Board / Backlog / Pages | ⌘0 / ⌘1 / ⌘2 / ⌘3 | in a project (pops to Home, then pushes) |
| | Show / Hide Sidebar | ⌃⌘S (system) | regular width |
| | Filter ▸ (Type, Assignee) | — | Board or Backlog |
| Go | Back | ⌘[ | the stack depth is above 1 |
| | Search | ⌘F | always (selects Search and focuses the field) |
| | Recent | ⇧⌘R | always |
| Issue | Set Status ▸ To Do / In Progress / Done | ⌥⌘1 / ⌥⌘2 / ⌥⌘3 | an issue is shown or focused |
| | Move Up / Move Down | ⌥⌘↑ / ⌥⌘↓ | Backlog or Board, issue focused |
| | Move to Previous / Next Status | ⌥⌘← / ⌥⌘→ | Board, card focused |
| | Move to Top / Bottom | ⇧⌥⌘↑ / ⇧⌥⌘↓ | Backlog or Board, issue focused |

### 4.3 Projects List

- **Purpose:** see, open, create, reorder and archive projects. It's the Projects tab's root in compact and floating-bar modes. With the sidebar visible, the sidebar plays this role.
- **Container and tree:** `ProjectsNavigationController` (the group's managing nav) → `ProjectsListViewController` → `UICollectionView` (list `.insetGrouped`, one section, `footerMode = .supplementary`).
- **Navigation bar:** large title "Projects" (`largeTitleDisplayMode = .always`), which collapses to inline on scroll. Trailing items, in visual order left to right:
  - `ellipsis.circle` with a menu: **Edit List** (`pencil`, toggles `isEditing`), **Archived Projects** (`archivebox`, pushes §4.7.3), **Settings…** (`gearshape`, sheet). In edit mode the button becomes a bold **Done**.
  - `UIBarButtonItem(systemItem: .add)` → New Project (Project Editor sheet).
- **Toolbar:** —
- **List and cells:** `UIListContentConfiguration.subtitleCell()` with `image` = project tile, `text` = name, `secondaryText` = key (monospaced). Accessories: `.label(text: "6")` (open issue count), `.disclosureIndicator(displayed: .whenNotEditing)`, `.reorder(displayed: .whenEditing)`. The footer reads "3 projects · On this iPhone" (or "iPad").
- **Swipe actions:** trailing **Archive** (`archivebox`, `systemPurple`, full swipe, undoable) and **Edit** (`pencil`, `systemGray`). No leading actions.
- **Context menu:** the default cell-highlight preview. Items: New Issue (`plus`), Edit Project… (`pencil`), Archive Project (`archivebox`), Open in New Window (iPad).
- **Empty state:** `.empty()` · `square.stack.3d.up` · "No Projects" · "Create a project to track issues and write pages." · button **New Project**.
- **Interactions:**
  - **Tap** selects the project's tab, which pushes Project Home.
  - **Long-press drag** reorders through `reorderingHandlers` and writes `sortIndex`. The sidebar order updates live.
  - **Keyboard:** ⌃⌘N New Project. ⌘E edits the focused project. ⌘⌫ archives the focused project (undoable).
- **Presentation:** Project Editor (§4.4) and Settings (§4.7) as sheets.
- **Dark mode and Dynamic Type:** tiles re-render for appearance. At accessibility sizes the tile caps at 44 pt and the secondary text wraps. The count label accessory keeps its intrinsic size.

### 4.4 Project Editor (sheet)

- **Purpose:** create or edit a project's name, key, summary, colour and icon, and archive it.
- **Container and tree:** `UINavigationController` → `ProjectEditorViewController` → `UICollectionView` whose section provider mixes list and grid sections:

| Section | Layout | Content |
|---|---|---|
| Preview | Custom section, one full-width item, clear background | A 72 pt project tile and the live name (`.title2`, semibold, centred) |
| Details | `.insetGrouped` list | **Name** (`UITextField`, placeholder "Name", `.words`, Return → Key) · **Key** (`UITextField`, placeholder "KEY", `.allCharacters`, no autocorrection, at most 5) · **Summary** (`UITextField`, placeholder "Summary (Optional)") |
| Colour | Grid: 6 columns (4 at accessibility sizes), items at least 44 × 44 pt, grouped-style background decoration item | 12 swatches: `circle.fill` in each system colour. The selected one gets a `circle` ring in `label`. |
| Icon | Grid: 6 columns (4 at accessibility sizes) | The 24 symbols from §8.4 in `.title3`. The selected one sits on a `tertiarySystemFill` circle, tinted with the project colour. |
| Actions (edit only) | `.insetGrouped` list | **Archive Project** (tinted text row, not red: it's reversible) |

- **Footers:**
  - Key, valid: "Issue IDs look like MOB-12."
  - Key, editing an existing project: "Changing the key relabels all 9 issues."
  - Key, invalid, in `systemRed`: "Use 2–5 letters or digits, starting with a letter." or "MOB is already used by Mobile App."
- **Navigation bar:** inline title "New Project" or "Edit Project". Leading `.cancel`. Trailing **Add** (create) or **Done** (edit), `style = .done`, enabled only when name and key are valid.
- **Toolbar, swipe actions, context menu:** —
- **Empty state:** —
- **Interactions:**
  - While creating, until the user touches Key, the key is auto-suggested as they type the name.
  - Picking a swatch or icon updates the preview and plays `UISelectionFeedbackGenerator`.
  - Grids are keyboard-focusable with arrow keys. Swatches have accessibility label "Blue" and the `.selected` trait when chosen.
  - ⌘↩ saves. Esc cancels.
- **Presentation:** §4.1.5 editor. Archive dismisses the sheet, archives with undo and selects another tab (§3.6).
- **Dark mode and Dynamic Type:** swatches use dynamic system colours. Text fields scale. Grid column count drops at accessibility sizes.

### 4.5 Project Home

- **Purpose:** the hub for one project. It shows status at a glance and leads to Board, Backlog and Pages.
- **Container and tree:** managing nav → `ProjectHomeViewController` → `UICollectionView` (`.insetGrouped`, readable width).
- **Navigation bar:** large title = project name. The back button is "Projects" in compact and floating-bar modes, and absent with the sidebar. Trailing items:
  - `plus` with a menu (shown on tap): **New Issue** ⌘N, **New Page** ⇧⌘N.
  - `ellipsis.circle` with a menu: **Edit Project…** (`pencil`), **Archive Project** (`archivebox`), **Open in New Window** (iPad).
- **Toolbar:** —
- **List and cells:**

| Section | Header | Rows |
|---|---|---|
| Summary | none | One custom list cell whose `contentView` hosts a `UIListContentView` (`subtitleCell`: tile, summary text or "No summary" in `tertiaryLabel`, secondary "3 of 9 done · 1 due soon") above a `UIProgressView` (`progressTintColor` = project colour). Not selectable. |
| Work | none | `UIListContentConfiguration.valueCell()` ×3: **Board** `rectangle.split.3x1` "9" · **Backlog** `list.number` "6" · **Pages** `doc.on.doc` "8". Icons are tinted with the project colour. `.disclosureIndicator()`. |
| Due Soon | "Due Soon" | Up to 5 IssueRows: open issues overdue or due within 7 days, by due date. Hidden if empty. |
| In Progress | "In Progress" | Up to 5 IssueRows by rank. Hidden if empty. |
| Recent Pages | "Recent Pages" | Up to 3 PageRows by `lastViewedAt`, falling back to `updatedAt`. Hidden if the project has no pages. |

- **Swipe actions:** IssueRows use §4.1.3, without Top. PageRows have none.
- **Context menu:** issue menu (without Move to Top or Bottom) and page menu (§4.13).
- **Empty state:** never blank, because the Work rows always show. A new project's summary reads "No issues yet".
- **Interactions:**
  - Tapping a Work row pushes Board, Backlog or Pages. Tapping an issue or page row pushes it.
  - **Keyboard:** ⌘1 / ⌘2 / ⌘3 push Board / Backlog / Pages. ⌘N and ⇧⌘N create. ⌘E edits the project.
- **Presentation:** Issue Editor sheet. The New Page alert (§4.13).
- **Dark mode and Dynamic Type:** at accessibility sizes `valueCell` stacks its text and value vertically (system), and the progress bar stays full width.

### 4.6 Recent

- **Purpose:** get back to recently viewed issues and pages from any project.
- **Container and tree:** `UINavigationController` → `RecentViewController` → `UICollectionView` (`.insetGrouped`, readable width, supplementary headers).
- **Navigation bar:** large title "Recent". Trailing `ellipsis.circle` menu: **Clear Recents** (`xmark.circle`, destructive attribute, undoable).
- **Toolbar:** —
- **List and cells:** sections by calendar bucket: **Today**, **Yesterday**, **Previous 7 Days**, **Earlier**. Rows are IssueRows (secondary text: "MOB-4 · Mobile App · In Progress") or PageRows (secondary: "Page · Mobile App"). Each row adds `.label` showing when it was viewed: the time for Today, the weekday for the last 7 days, the date otherwise. At most 50 items.
- **Swipe actions:** trailing **Remove** (`xmark`, `systemGray`, undoable).
- **Context menu:** issue or page menu, plus **Remove from Recent**.
- **Empty state:** `.empty()` · `clock` · "No Recent Items" · "Issues and pages you open will appear here." No button.
- **Interactions:**
  - Tapping a row pushes the item onto this tab's stack.
  - On returning, reordering is applied in `viewDidAppear`, so rows never move under a finger mid-transition.
  - **Keyboard:** ⇧⌘R.
- **Presentation:** —
- **Dark mode and Dynamic Type:** the time label wraps under the title at accessibility sizes (system list behaviour).

### 4.7 Settings

- **Purpose:** People, Labels, Archived Projects and data management.
- **Container and tree:** `UINavigationController` → `SettingsViewController` → `UICollectionView` (`.insetGrouped`, readable width). In compact it is presented as a sheet (§4.1.5) with trailing **Done**. On iPad with the sidebar it's the Settings tab, with no Done.
- **Navigation bar:** large title "Settings".
- **List and cells:**

| Section | Rows (`valueCell` unless noted) |
|---|---|
| Library | **People** `person.2` "4" › · **Labels** `tag` "11" › · **Archived Projects** `archivebox` "0" › |
| Data | **Export Data…** `square.and.arrow.up` (share sheet with `Projects Export 2026-11-29.json`) · **Restore Sample Data…** `arrow.counterclockwise` · **Erase All Data…** (`.cell()` with text in `systemRed`) |
| Data footer | "Projects keeps everything on this iPhone. Nothing is synced or sent anywhere." |
| About | **Version** "1.0 (1)" (not selectable) |

- **Alerts:**
  - **Restore Sample Data?** "This adds the three sample projects again. Your own projects aren't changed." Buttons: **Cancel** / **Restore**.
  - **Erase All Data?** "This deletes every project, issue, page, person and label on this device. You can't undo this." Buttons: **Cancel** / **Erase** (destructive).
- **Swipe actions, context menu:** —
- **Interactions:** ⌘, opens. Esc dismisses the sheet.

#### 4.7.1 People (pushed)

- **Navigation bar:** large title "People", trailing `.add` → **Add Person** alert (text field "Name", buttons **Cancel** / **Add**).
- **List and cells:** `.insetGrouped`. `subtitleCell`: avatar image, name, secondary "3 assigned issues".
- **Interactions:** tap → **Rename** alert (prefilled, buttons **Cancel** / **Save**).
- **Swipe actions:** trailing **Delete**. If the person has assignments, confirm first: "Delete Ana Silva? 3 issues will become unassigned." Undoable either way.
- **Empty state:** `person.2` · "No People" · "Add people so you can assign issues to them." · button **Add Person**.

#### 4.7.2 Labels (pushed)

- **List and cells:** `.insetGrouped`. `valueCell`: text `#offline`, value "4 issues".
- **Navigation bar:** `.add` → **New Label** alert.
- **Interactions:** tap → **Rename** alert.
- **Swipe actions:** trailing **Delete** (no confirmation, undoable).
- **Empty state:** `tag` · "No Labels" · "Add labels to issues to group related work."

#### 4.7.3 Archived Projects (pushed, from Settings or the Projects list menu)

- **List and cells:** `subtitleCell`: tile, name, secondary "Archived 3 Nov · 23 issues · 8 pages".
- **Swipe actions:** leading **Unarchive** (`tray.and.arrow.up`, `systemBlue`). Trailing **Delete** → alert "Delete Old Site Permanently?" "Its 23 issues and 8 pages will be deleted. You can't undo this." Buttons: **Cancel** / **Delete** (destructive).
- **Context menu:** the same two actions.
- **Empty state:** `archivebox` · "No Archived Projects" · "Projects you archive are kept here."

### 4.8 Backlog

- **Purpose:** rank everything that isn't done, triage it fast, and capture new issues without leaving the list.
- **Container and tree:** managing nav → `BacklogViewController` → `UICollectionView` (list `.plain`, separators on, one section, `footerMode = .supplementary`). Edit mode adds a navigation-controller toolbar. The collection view's bottom is pinned to `view.keyboardLayoutGuide.topAnchor`, so the quick-add row is never hidden by the keyboard.
- **Navigation bar:** large title "Backlog". Back button is the project name.

  | Mode | Leading | Trailing (left to right) |
  |---|---|---|
  | Normal | back | **Select** (text) · filter `line.3.horizontal.decrease.circle` (`.fill` when a filter is on) · `plus` |
  | Editing | **Select All** / **Deselect All** (hides the back button) | **Done** (bold) |

  - **Filter menu:**
    - **Type ▸** Task ✓ / Bug ✓ / Story ✓. Toggles marked `keepsMenuPresented`, so several can change in one go.
    - **Assignee ▸** Anyone / Unassigned / each person (`.singleSelection`).
    - **Clear Filters**, disabled when no filter is set.
  - **`plus`** is a `UIBarButtonItem(primaryAction:menu:)`. Tap: add a quick-add row. Long-press menu: **New Issue with Details…**, which opens the Issue Editor.
- **Toolbar (edit mode only).** In compact, the tab bar hides with `setTabBarHidden(true, animated:)` (iOS 18) and the navigation toolbar shows, following the Photos and Files pattern:

  `[Move ▸ (menu: To Do / In Progress / Done)]  ⟷  [Priority ▸]  ⟷  [Assignee ▸]  ⟷  [trash]`

  The items are disabled until something is selected. The toolbar title area reads "3 Selected".
- **List and cells:**
  - IssueRows (§4.1.2) by rank.
  - **Quick-add row:** the last row while active. A custom list cell with a leading `checkmark.square` (`tertiaryLabel`), a `UITextField` (placeholder "New Issue", `returnKeyType = .next`) and a trailing `.detail()` accessory (ⓘ) that opens the Issue Editor with the typed title.
  - **Footer:** "6 issues · 2 in progress" (`.groupedFooter`-style text in a plain footer).
- **Swipe actions:** §4.1.3. Leading: Start or Done (Done animates the row out). Trailing: Delete and Top.
- **Context menu:** the full issue menu (§4.1.3) with preview. In edit mode with a selection, long-pressing a selected row returns a **multi-item** menu (`contextMenuConfigurationForItemsAt:` with several index paths) titled "3 Issues": Status ▸, Priority ▸, Assignee ▸, Move to Top, Delete.
- **Drag and drop:**
  - **Reorder** with a long-press drag in normal mode, or the reorder handle in edit mode, through `reorderingHandlers` (the quick-add row can't move). `didReorder` computes the new rank from the final snapshot's neighbours (§2.8).
  - **Multi-item drag:** tap more rows during a drag to add them (`itemsForAddingTo:`). They land together, keeping their relative order.
  - **Drag out:** an `NSItemProvider` with plain text "MOB-4 Offline map downloads for saved trails", so issues drop into Notes or Mail.
  - **Drop in from other apps:** plain text proposes `.copy`, and each non-empty line becomes a new To Do Task at the drop point. Internal drags propose `.move`.
  - **Two-finger pan to multi-select:** `shouldBeginMultipleSelectionInteractionAt` returns `true`, and the pan enters edit mode automatically.
- **Quick add behaviour:**
  - Return with text creates a To Do Task at the bottom (rank `max + 1024`), inserts it above the quick-add row with animation, and leaves the cursor in a fresh empty quick-add row.
  - Return with no text, or tapping elsewhere, ends quick add. Leftover text is committed first.
  - Pasting several lines creates one issue per line.
  - `keyboardDismissMode = .interactive`.
- **Empty state:**
  - No open issues: `.empty()` · `checkmark.circle` · "Backlog Is Clear" · "Issues that aren't done show up here, in rank order." · button **New Issue** (starts quick add).
  - Filtered to nothing: `line.3.horizontal.decrease.circle` · "No Matching Issues" · "No issues match the current filters." · button **Clear Filters**.
- **Keyboard (iPad):**
  - ⌘N Issue Editor.
  - ⌥⌘↑ / ⌥⌘↓ move the focused issue. ⇧⌥⌘↑ / ⇧⌥⌘↓ move it to the top or bottom.
  - ⌥⌘1–3 set status. ⌘⌫ deletes.
  - In edit mode, ⌘A selects all and Space toggles the focused row. Return opens.
- **Presentation:** Issue Editor sheet from ⓘ, from long-pressing `plus`, from ⌘N or from Edit….
- **Dark mode and Dynamic Type:** rows grow and secondary text wraps to 2 lines at accessibility sizes. Toolbar items show the large content viewer on long-press (system behaviour for bar items).

### 4.9 Board

- **Purpose:** see a project's work by status and move issues between statuses.
- **Container and tree:**

```
BoardViewController                         view.backgroundColor = systemGroupedBackground
└─ boardView: UICollectionView  (outer, pinned to safe area, alwaysBounceVertical = false)
   └─ UICollectionViewCompositionalLayout(sectionProvider:)   ← THE custom layout
      1 section · 3 items (one per status column)
      ├─ compact:  group = 1 item, width = min(container − 48, 360), height = .fractionalHeight(1)
      │            orthogonalScrollingBehavior = .groupPagingCentered, interGroupSpacing = 12
      ├─ regular, 3 × minWidth fits:  group = 3 items × .fractionalWidth(1/3), behaviour = .none
      └─ regular, doesn't fit:        group = 1 item × minWidth, behaviour = .continuous
         minWidth = 260 pt (340 pt at accessibility sizes) · section insets 8/16/8/16
      └─ BoardColumnCell (UICollectionViewCell) × 3
         └─ UIStackView (vertical)
            ├─ header: status symbol · UILabel(.headline) "In Progress" · UILabel(.subheadline,
            │          secondaryLabel) "3" · UIButton(.plain, plus) "Add Issue to In Progress"
            └─ columnView: UICollectionView (inner, vertical scroll, its own focus group)
               layout: compositional, item & group height .estimated(96), interGroupSpacing 8,
                       insets 4/0/16/0
               cells: IssueCardCell + IssueCardContentConfiguration (custom, §1.6)
               backgroundView: UIContentUnavailableView when the column is empty
```

- **Issue card:**

  | Part | Spec |
  |---|---|
  | Row 1 | Type symbol (`.caption1` scale, type colour) · key (`.caption1`, `secondaryLabel`, monospaced digits) · trailing priority symbol |
  | Row 2 | Title, `.subheadline` semibold, 3 lines (6 at accessibility sizes). Done cards use `secondaryLabel`. |
  | Row 3 | Labels `#a #b` (`.caption1`, 1 line, tail truncation) · due date (`calendar` + "12 Dec", coloured as IssueRow) · 20 pt initials avatar |
  | Accessibility sizes | Row 3 stacks vertically |
  | Background | List-cell background configuration (`UIBackgroundConfiguration.listCell()`, or `listGroupedCell()` before iOS 18), `backgroundColor = secondarySystemGroupedBackground`, `cornerRadius = 10`. System highlight and selection transforms. |
  | Focus and pointer | `focusEffect = UIFocusHaloEffect(roundedRect:cornerRadius: 10)`. `UIPointerInteraction` with a `.lift` style. |

- **Navigation bar:** inline (`largeTitleDisplayMode = .never`).
  - **Compact:** `titleView` is a `UISegmentedControl` with segments **To Do · In Progress · Done**. It tracks the centred column (the orthogonal section's `visibleItemsInvalidationHandler`), and tapping a segment pages to that column. The back title shortens automatically. Trailing: the filter menu (same as Backlog).
  - **Regular:** title "Board". Trailing: `plus` (Issue Editor, status To Do) and the filter menu.
- **Toolbar:** —
- **Swipe actions:** — (cards aren't list rows. Use the menu.)
- **Context menu:** the issue menu (§4.1.3) with preview. Its **Status ▸** submenu is the menu route between columns. Move to Top / Bottom act within the column.
- **Empty state:**
  - No issues in the project: the view controller's `.empty()` · `rectangle.split.3x1` · "No Issues" · "Create an issue and it appears in To Do." · button **New Issue**.
  - Empty column: background `UIContentUnavailableView` showing just the text "No Issues" (`.subheadline`, `secondaryLabel`). When filtered: "No Matching Issues".
- **Drag and drop (the core interaction):**
  - **Setup:** every column view has `dragDelegate`, `dropDelegate` and `dragInteractionEnabled = true`. The last is required on iPhone.
  - **Starting a drag** (`itemsForBeginning`): one `UIDragItem` whose provider holds plain text "MOB-4 Offline map downloads for saved trails", with `localObject` = issue ID and `session.localContext` = `"board.<projectId>"`. Tapping other cards adds them (`itemsForAddingTo:`).
  - **Hovering** (`dropSessionDidUpdate`): a local session proposes `.move` + `.insertAtDestinationIndexPath`. External sessions are `.forbidden`, since the board only takes its own cards. The column under the drag tints its background `tertiarySystemFill`.
  - **Dropping** (`performDrop`): new status = the column's status. New rank = midpoint of the destination neighbours, with the moved cards excluded. One undoable "Move Issue" command. `coordinator.drop(_:toItemAt:)` animates the card into place, and both columns re-snapshot.
  - **Preview:** `dragPreviewParametersForItemAt` returns a 10 pt rounded `visiblePath`.
  - **Feedback:** the system plays the lift haptic. Entering a different column plays `UISelectionFeedbackGenerator`. Dropping into Done plays `.success`.
  - **Edge auto-paging (compact, custom, §1.6):** while a drag hovers within 32 pt of the left or right edge for 0.4 s, the board pages to the adjacent column, repeating every 0.6 s while held. The location comes from the column drop delegates.
  - **Long-press:** brings up the context menu. Lifting and moving the finger turns it into a drag (system integration).
- **Non-drag alternatives (required, equivalent):**
  1. Context menu → **Status ▸**, and Move to Top / Bottom.
  2. Issue Detail → Status pop-up.
  3. **VoiceOver custom actions** on each card: "Move to To Do", "Move to In Progress" or "Move to Done" (the two that apply), plus "Move Up", "Move Down" and "Open".
  4. **Keyboard:** ⌥⌘← / ⌥⌘→ move to the adjacent status, keeping rank. ⌥⌘↑ / ⌥⌘↓ swap with the neighbour. ⇧⌥⌘↑ / ⇧⌥⌘↓ go to the top or bottom.

  After any move, focus follows the card (`UIFocusSystem` focus update), the board pages to it in compact, and VoiceOver announces "MOB-4 moved to In Progress, position 1 of 3".
- **Other interactions:**
  - Tapping a card pushes Issue Detail.
  - A column's `plus` opens the Issue Editor with that status preset.
  - **Focus groups:** one per column (`focusGroupIdentifier = "board.<status>"`). Tab and ⇧Tab move between columns, arrow keys move within one.
  - ⌘N opens the Issue Editor.
- **VoiceOver structure:**
  - Each column cell is `accessibilityContainerType = .semanticGroup` with label "In Progress, 3 issues", and its header carries `.header`.
  - Cards read like IssueRows.
  - Column cells provide `accessibilityDropPointDescriptors` ("Top of In Progress", "End of In Progress") and cards provide `accessibilityDragSourceDescriptors`, so VoiceOver users can drag too.
- **Presentation:** Issue Editor sheet. Issue Detail push.
- **Dark mode and Dynamic Type:**
  - Cards (`secondarySystemGroupedBackground`) lift off the board (`systemGroupedBackground`) in both appearances, with no shadows.
  - Columns widen at accessibility sizes. Headers wrap the count under the title.
  - With Reduce Motion, programmatic paging isn't animated.

### 4.10 Issue Detail

- **Purpose:** read an issue and change its fields at once, without going into an editor.
- **Container and tree:** pushed `IssueDetailViewController` → `UICollectionView` (`.insetGrouped`, readable width, `selfSizingInvalidation = .enabledIncludingConstraints`).
- **Navigation bar:** inline title = issue key, e.g. "MOB-4" (`largeTitleDisplayMode = .never`). Trailing items:
  - **Edit** (`UIBarButtonItem(systemItem: .edit)`) → Issue Editor.
  - `ellipsis.circle` menu: **Copy Issue ID**, **Share…**, **Open in New Window** (iPad), then a divider, then **Delete Issue** (destructive).
- **Toolbar:** —
- **List and cells:**

| Section | Rows |
|---|---|
| Title (no header) | `subtitleCell` with overrides: `image` = type symbol (`.title3` scale), `text` = title in `.title2` semibold with `numberOfLines = 0`, `secondaryText` = "Story · Mobile App". Tapping it opens the editor with the title focused. |
| **Details** | `valueCell` rows, each with a leading symbol:<br>• **Status:** status symbol, `.popUpMenu(statusMenu)` (shows "In Progress")<br>• **Priority:** priority symbol or `minus`, `.popUpMenu`<br>• **Type:** type symbol, `.popUpMenu`<br>• **Assignee:** avatar or `person.crop.circle` (`tertiaryLabel`), `.popUpMenu` (Unassigned + people)<br>• **Labels:** `tag`, secondary text `#offline #performance` or "None", `.disclosureIndicator` → Labels Picker<br>• **Due Date:** `calendar` (`calendar.badge.exclamationmark` in `systemRed` if overdue). With no date: `.customView` button **Add Date**. With a date: `.customView(UIDatePicker)` (`.compact`, `.date`) plus `.customView` `xmark.circle.fill` ("Remove Due Date") |
| **Description** | One cell hosting a `UITextView`: `isEditable = false`, `isSelectable = true`, `isScrollEnabled = false`, rendered markdown (§4.14.4), `textContainerInset` 0, background clear. If empty: a `.cell()` row "Add Description" in tint colour → editor with the description focused. |
| Description footer | "Created 12 Nov 2026 · Updated 2 hours ago · Completed 3 Dec" (`.groupedFooter`) |
| Actions | **Delete Issue** (`.cell()`, `systemRed` text) → action sheet confirm (**Delete Issue** / **Cancel**) from the row, because the screen goes away. Then delete, pop, and register undo. |

- **Swipe actions:** — (swipe-back is the system edge pan).
- **Context menu:** links in the description use `textView(_:menuConfigurationFor:defaultMenu:)`. An issue link previews with `IssuePreviewViewController` and offers **Open**. A URL keeps the system menu.
- **Empty state:** —. If the issue is deleted elsewhere, the screen pops itself.
- **Interactions:**
  - Every pop-up change applies at once as one undoable command and reconfigures only that row. Status → Done plays `.success`.
  - Tapping a link goes through `textView(_:primaryActionFor:defaultAction:)`: `projects://issue/…` pushes Issue Detail, and http(s) links open in Safari (default action).
  - `lastViewedAt` is set in `viewDidAppear`.
  - **Keyboard:** ⌘E Edit. ⌥⌘1–3 Status. ⌘⌫ Delete (with the confirmation). ⌘[ Back.
- **Presentation:** Issue Editor sheet. Labels Picker: popover from the Labels cell (iPad), sheet `[.medium(), .large()]` (iPhone). Delete confirmation: action sheet.
- **Dark mode and Dynamic Type:** the title wraps without limit. `valueCell` stacks label and value at accessibility sizes, and the compact date picker scales with the system. The description uses scaled text styles throughout, so it re-renders when the content size category changes (`registerForTraitChanges`).

### 4.11 Issue Editor (sheet)

- **Purpose:** create an issue, or edit every field of one. It's the main place to edit title and description text.
- **Container and tree:** `UINavigationController` → `IssueEditorViewController` → `UICollectionView` (`.insetGrouped`, readable width, `keyboardDismissMode = .interactive`, bottom pinned to `keyboardLayoutGuide`).
- **Navigation bar:** inline title "New Issue" or "Edit MOB-4". Leading **Cancel** (`.cancel`). Trailing **Add** or **Done** (`style = .done`), disabled while the trimmed title is empty.
- **Toolbar:** — (the formatting bar is the keyboard accessory).
- **List and cells:**

| Section | Rows |
|---|---|
| Project (create only, when opened outside a project) | **Project** row with `.popUpMenu` of active projects. Defaults to the last used. |
| Main | **Title:** `UITextField` (placeholder "Title", `.body`, Return → Description) · **Type:** a full-width `UISegmentedControl` **Task · Bug · Story** in a cell |
| **Description** | A self-sizing `UITextView` (scrolling off, minimum 6 lines, placeholder "Add a description") with the formatting bar. Footer: "Markdown supported: \*\*bold\*\*, \_italic\_, \`code\`, lists, links. Type an issue key like MOB-4 to link it." |
| **Details** | **Status:** `UISegmentedControl` **To Do · In Progress · Done** · **Priority:** `.popUpMenu` · **Assignee:** `.popUpMenu` · **Labels** › (pushes the Labels Picker inside this sheet's nav) · **Due Date:** `UISwitch` accessory. Turning it on inserts a row with `UIDatePicker` (`.inline`, `.date`, default tomorrow), animated. This is the Reminders pattern. |
| Footer (edit only) | "Created 12 Nov 2026 · Updated 2 hours ago" |

- **Formatting bar** (shared with the Page editor):
  - **iPhone:** `inputAccessoryView` is a `UIToolbar` with **Heading ▸** (`textformat.size`: Heading 1, Heading 2, Heading 3, Body), **Bold** `bold`, **Italic** `italic`, **Code** `chevron.left.forwardslash.chevron.right`, **Bulleted List** `list.bullet`, **Numbered List** `list.number`, **Checklist** `checklist`, **Link** `link`, **Insert Issue Link ▸** `number` (recent issues), flexible space, **Dismiss Keyboard** `keyboard.chevron.compact.down`.
  - **iPad:** the same items go in `inputAssistantItem.leadingBarButtonGroups` and `trailingBarButtonGroups`, so they sit in the shortcuts bar. That bar also appears with a hardware keyboard.
  - **Behaviour:** each action wraps the selection or prefixes the current lines through `UITextInput.replace(_:withText:)`, so the text view's undo stack records it.
  - **Shortcuts:** ⌘B, ⌘I and ⌘K are handled by overriding the standard `toggleBoldface(_:)` and `toggleItalics(_:)` actions plus a custom ⌘K command.
- **Swipe actions, context menu:** —. The text view's edit menu gains **Insert Issue Link** through `textView(_:editMenuForTextIn:suggestedActions:)`.
- **Empty state:** —
- **Interactions:**
  - **Create:** the title field becomes first responder when the sheet appears. **Add** creates the issue with rank `max + 1024`, using the preset status if opened from a column, dismisses, and announces "MOB-10 created" to VoiceOver. The app doesn't navigate to the new issue.
  - **Edit:** **Done** saves every change as one "Edit Issue" undo step.
  - **Dirty handling:** dirty = differs from the initial values. Then `isModalInPresentation = true`. Cancel or swipe-down while dirty shows the action sheet (§4.1.5).
  - **Keyboard:** ⌘↩ saves. Esc cancels. Return in Title moves to Description.
  - The draft is saved into the scene's restoration activity (§3.5).
- **Presentation:** §4.1.5 editor. The Labels Picker is pushed inside the sheet.
- **Dark mode and Dynamic Type:** at accessibility sizes the Type and Status segmented controls (which can't wrap) are swapped for `.popUpMenu` rows. The inline date picker scales with the system.

### 4.12 Labels Picker

- **Purpose:** choose an issue's labels and create new ones on the spot.
- **Container and tree:** `UINavigationController` (when presented) → `LabelsPickerViewController` → `UICollectionView` (`.insetGrouped`) with `navigationItem.searchController`. The search field has placeholder "Search or Create Label", `hidesSearchBarWhenScrolling = false` and `obscuresBackgroundDuringPresentation = false`.
- **Navigation bar:** inline title "Labels". Trailing **Done** when presented. When pushed in the editor, there's a back button instead.
- **List and cells:**
  - `.cell()` rows with text `#name` and `.checkmark()` when selected. Tapping toggles.
  - When the query has no exact match, a first section holds one row: `plus.circle.fill` "Create “#offline-maps”" (tint colour).
  - Footer at the limit: "Up to 10 labels per issue."
- **Swipe actions, context menu:** —
- **Empty state:** no labels and no query: `.empty()` · `tag` · "No Labels" · "Type a name above to create one."
- **Interactions:**
  - Changes apply live: to the issue from Issue Detail (undoable), or to the draft from the editor.
  - The search field is focused on appear on iPad.
  - Return creates the label when there's no exact match, otherwise toggles the first match. Esc dismisses.
- **Presentation:** popover (`sourceView` = Labels cell, 340 × 480) on iPad. Adaptive sheet `[.medium(), .large()]` with grabber on iPhone. A push inside the Issue Editor.
- **Dark mode and Dynamic Type:** standard list.

### 4.13 Pages Tree

- **Purpose:** browse a project's page hierarchy, reach recent pages, and create and organise pages.
- **Container and tree:** managing nav → `PagesViewController` → `UICollectionView` (`.insetGrouped`, readable width). Two sections:
  - **Recent:** flat, up to 3 pages.
  - **All Pages:** hierarchical, built with `NSDiffableDataSourceSectionSnapshot.append(_:to:)`. Expansion goes through `sectionSnapshotHandlers` and is persisted per project.
- **Navigation bar:** large title "Pages". Trailing: `editButtonItem` and `UIBarButtonItem(systemItem: .add)` (rightmost) → **New Page** alert (top level).
- **Toolbar:** —
- **List and cells:**
  - **All Pages:** PageRow `.cell()` (`doc.text` tinted with the project colour, title). Accessories:
    - `.outlineDisclosure(options: .init(style: .cell))` on pages with children. Only the chevron toggles; tapping the row opens the page.
    - `.delete(displayed: .whenEditing)` and `.reorder(displayed: .whenEditing)`.
  - **Indentation:** comes from the section snapshot level, clamped at 6.
  - **Recent:** `subtitleCell` with secondary "Updated 2 days ago" and `.disclosureIndicator()`.
- **Swipe actions:**
  - Leading **New Child** (`doc.badge.plus`, `systemBlue`).
  - Trailing **Delete** (destructive). A leaf page is deleted at once, with undo. A page with children gets an action sheet: "Delete Architecture and its 2 child pages?" with **Delete 3 Pages** (destructive) and **Cancel**.
- **Context menu:** the *page menu*, also used in Project Home, Recent and Search:

```
Open                  arrow.right.circle
New Child Page        doc.badge.plus
──────────────────
Move…                 folder               → Move Page sheet (§4.15)
Move Up               arrow.up             (disabled for the first sibling)
Move Down             arrow.down           (disabled for the last sibling)
──────────────────
Share…                square.and.arrow.up  → "<Title>.md" file
Copy Link             link                 → "[Title](projects://page/<uuid>)" on the pasteboard
Open in New Window    macwindow.badge.plus (iPad)
──────────────────
Delete Page           trash                .destructive
```

  **Preview:** the page rendered read-only at 340 × 440 pt. Tapping it commits a push.
- **Drag and drop (All Pages section only):**
  - **Starting a drag:** the item provider holds plain text (`# Title` plus the body), so it drops into Notes. `localObject` = page ID.
  - **Dropping between rows:** `.move` + `.insertAtDestinationIndexPath`. The page becomes a sibling placed *before* the row below the gap, with that row's parent. At the very end it becomes the last top-level page.
  - **Dropping onto a row:** hovering over the middle half of a row proposes `.insertIntoDestinationIndexPath` (the row highlights), and the page becomes that row's last child. A collapsed target expands after a 1 s hover (spring-loaded).
  - **Forbidden targets:** the page itself and its descendants. The Recent section accepts no drops.
  - One undoable "Move Page".
- **Non-drag alternatives:** Move… sheet. Move Up and Move Down. VoiceOver custom actions: Move Up, Move Down, Move…, New Child Page. Expand and collapse use the outline disclosure's own accessibility actions.
- **Empty state:** `.empty()` · `doc.text` · "No Pages" · "Pages hold specs, notes and decisions for this project." · button **New Page**.
- **New Page alert:**
  - Title "New Page", or "New Child Page" with message "Inside Architecture".
  - Text field placeholder "Title". Buttons **Cancel** / **Create**.
  - **Create** inserts the page at the end of its siblings, expands the parent, and pushes the Page screen **in edit mode** with the cursor in the body.
- **Interactions:**
  - Tapping a row pushes the Page screen.
  - **Keyboard:** ⇧⌘N New Page. → / ← expand or collapse the focused row (`UIKeyCommand` with `wantsPriorityOverSystemBehavior = true`). Return opens. ⌘⌫ deletes.
- **Presentation:** New Page alert. Move Page sheet. Delete action sheet.
- **Dark mode and Dynamic Type:** at accessibility sizes, indentation per level shrinks to 10 pt so deep trees stay readable.

### 4.14 Page (reader and editor)

- **Purpose:** read a page, and edit it in place.
- **Container and tree:** pushed `PageViewController`, a container that swaps between two children with a 0.2 s cross-dissolve (instant with Reduce Motion):
  - **`PageReaderViewController`:** one scrolling `UITextView` (TextKit 2) with `isEditable = false`, `isSelectable = true` and `isFindInteractionEnabled = true`. Text is laid out within the readable content guide, on `systemBackground`.
  - **`PageEditorViewController`:** one scrolling `UITextView` with `isEditable = true`, `isFindInteractionEnabled = true`, raw markdown in `.body`, `keyboardDismissMode = .interactive`, bottom pinned to `keyboardLayoutGuide`, and the formatting bar from §4.11.

#### 4.14.1 Navigation bar

| | iPhone | iPad |
|---|---|---|
| Style | default (`.navigator`) | `navigationItem.style = .editor`: title leading-aligned after the back button |
| Title | Page title, inline (`largeTitleDisplayMode = .never`) | same |
| Title menu | `titleMenuProvider` → **Rename** (system suggested action; `renameDelegate` gives inline renaming in the bar), **Move…**, **Share…** (suggested export), **Find in Page** (`text.magnifyingglass`) | same |
| Leading, read | back | back, then **Pages** `list.bullet.indent` → Pages Tree popover (§4.1.5 picker, current page highlighted) |
| Trailing, read | `ellipsis.circle` page menu (§4.13, plus Find in Page) · `editButtonItem` (**Edit**) | same |
| Leading, edit | **Cancel** (`hidesBackButton = true`) | same |
| Centre, edit | — | `centerItemGroups`: **Undo** `arrow.uturn.backward` · **Redo** `arrow.uturn.forward` |
| Trailing, edit | `editButtonItem` (**Done**, bold) | same |

#### 4.14.2 Read mode

The reader's attributed text is built in this order:
1. **Breadcrumb**, `.footnote`, `secondaryLabel`: "Mobile App › Product Brief › ". Each *page* ancestor is a `projects://page/<id>` link that pushes that page. The project name is plain text.
2. **Meta**, `.footnote`, `secondaryLabel`: "Updated 3 days ago".
3. **Body** rendered by §4.14.4.
4. **Child pages**, if any: "Child Pages" (`.headline`), then one link per child, each preceded by a `doc.text` attachment.

- **Empty body and no children:** `contentUnavailableConfiguration` `.empty()` · `doc.text` · "Empty Page" · "Add notes, specs or decisions." · button **Edit**.
- `lastViewedAt` is set in `viewDidAppear`.
- **Links:** `textView(_:primaryActionFor:defaultAction:)` routes `projects://` links internally. Issue and page links get previews through `textView(_:menuConfigurationFor:defaultMenu:)`.
- **Find in Page:** ⌘F (overrides global Search on this screen), ⌘G and ⇧⌘G, or the menu item. It uses the system `UIFindInteraction` find bar.

#### 4.14.3 Edit mode

- **Entering:** **Edit** or ⌘E, or the New Page flow. The cursor goes to the end of the text, the keyboard shows, and the interactive pop gesture is disabled.
- **Done** (⌘↩): saves the body (bumps `updatedAt`, one "Edit Page" undo step), switches to the reader and keeps the reading position. It maps the first visible source line to the nearest rendered offset, best effort.
- **Cancel** (Esc): if dirty, an action sheet from Cancel offers **Discard Changes** / **Keep Editing**. Otherwise it simply returns to read mode.
- **Rename:** works in both modes through the title menu. `navigationItemShouldEndRenaming` rejects empty titles. Saving registers an undoable "Rename Page".
- **Find and Replace:** the system `UIFindInteraction` replace UI (⌥⌘F).
- **Shortcuts:** ⌘B, ⌘I and ⌘K format. ⇧⌘N creates a child page of this page.
- **Draft:** autosaved to the scene's restoration activity every 2 s and on backgrounding.

#### 4.14.4 Markdown subset and rendering (shared by pages and issue descriptions)

A pure function `(markdown, traitCollection) → NSAttributedString`, cached per (id, `updatedAt`, content size category). Colours are dynamic, so appearance changes need no re-render.

| Markdown | Rendering |
|---|---|
| `# ` / `## ` / `### ` (deeper levels render as `###`) | `.title1` bold / `.title2` bold / `.title3` semibold. Paragraph spacing before 20 / 14 / 10 pt. `NSAttributedString.Key.accessibilityTextHeadingLevel` = 1 / 2 / 3, so the VoiceOver Headings rotor works. |
| Paragraphs | `.body`. A blank line separates paragraphs. A **single newline is a line break**: it's a phone-first app, matching GitHub comments. |
| `**bold**` · `*italic*` / `_italic_` · `~~strike~~` | Symbolic font traits of the surrounding style · strikethrough |
| `` `code` `` | Monospaced font scaled by `UIFontMetrics(forTextStyle: .body)`, `backgroundColor = tertiarySystemFill` |
| Fenced code block (three backticks) | Monospaced, `tertiarySystemFill` background on the range, 12 pt head indent, character wrapping. No syntax colouring. |
| `- ` / `* ` / `1. ` (nested by 2 spaces, up to 3 levels) | "•" or "1." markers with a hanging indent through `NSParagraphStyle` (`headIndent` plus tab stops) |
| `- [ ] ` / `- [x] ` | SF Symbol attachments `square` (`secondaryLabel`) and `checkmark.square.fill` (`systemGreen`), with accessibility labels "Not done" and "Done". Read-only in the MVP. |
| `> quote` | `.body` italic, `secondaryLabel`, 16 pt head indent |
| `[text](url)`, bare `https://…` | `.link` attribute in tint colour |
| `---` | A centred `· · ·` paragraph in `tertiaryLabel` (honest, no custom drawing) |
| Issue keys `\b[A-Z][A-Z0-9]{1,4}-\d+\b` | A `projects://issue/KEY-N` link, **only** if the issue exists and its project is active. Otherwise plain text. |
| Images, tables, raw HTML, footnotes | Shown as literal text (images show their alt text as a link) |
| Backslash escapes | Supported before any of: asterisk, underscore, backtick, `#`, `[`, `]`, `-`, backslash |

### 4.15 Move Page (sheet)

- **Purpose:** reparent a page without dragging.
- **Container and tree:** `UINavigationController` → `MovePageViewController` → `UICollectionView` (`.insetGrouped`, outline, every node expanded).
- **Navigation bar:** inline title "Move Page", with `navigationItem.prompt` = "Offline Maps" (the page being moved). Leading **Cancel**. Trailing **Move** (`.done`), enabled once the chosen destination differs from the current parent.
- **List and cells:**
  - First row: **Mobile App** with the project tile and secondary text "Top Level".
  - Then the tree as `.cell()` rows. Tapping selects, and the selected row shows `.checkmark()`. The current parent shows `.label(text: "Current")`.
  - The page itself and its descendants are disabled: `secondaryLabel`, not selectable, accessibility trait `.notEnabled`.
- **Result:** the page becomes the last child of the destination. One undoable "Move Page". The destination expands in the tree.
- **Swipe actions, context menu:** —
- **Empty state:** — (Top Level always exists).
- **Interactions:** arrow keys move focus, Return selects, ⌘↩ moves, Esc cancels.
- **Presentation:** iPhone `.pageSheet` `[.medium(), .large()]` with grabber. iPad `.formSheet`.
- **Dark mode and Dynamic Type:** standard list.

### 4.16 Search

- **Purpose:** find any issue or page in any active project.
- **Container and tree:** `UINavigationController` → `SearchViewController` → `UICollectionView` (list `.plain`, supplementary headers). `navigationItem.searchController = UISearchController(searchResultsController: nil)`, configured with:
  - `obscuresBackgroundDuringPresentation = false`, `hidesSearchBarWhenScrolling = false`, `preferredSearchBarPlacement = .stacked`.
  - `searchBar.placeholder = "Issues and Pages"`.
  - `searchBar.scopeButtonTitles = ["All", "Issues", "Pages"]`, `scopeBarActivation = .onSearchActivation`.
  - `searchResultsUpdater = self`.
- **Navigation bar:** large title "Search", which collapses as results scroll. No bar buttons.
- **Toolbar:** —
- **Tokens and suggestions:**
  - When the last typed word (2+ characters) prefixes a project name or key, or a status name, `searchController.searchSuggestions` offers `UISearchSuggestionItem`s:
    - "Mobile App", description "Project · MOB", with the project tile as icon.
    - "In Progress", description "Status", with the status symbol.
  - Choosing a suggestion replaces the word with a `UISearchToken` (icon and text, `representedObject` = ID) in `searchTextField.tokens`.
  - **Matching across tokens:** several project tokens combine with OR, several status tokens combine with OR, and the two kinds combine with AND. Backspace deletes tokens (system behaviour).
- **Content states:**

| State | Content |
|---|---|
| No query, no tokens, recents exist | Section "Recent Searches": `.cell()` rows (`magnifyingglass`, query). Tap re-runs the search. Trailing swipe **Delete**. Last row **Clear Recent Searches** (tint colour). |
| No query, no recents | `.empty()` · `magnifyingglass` · "Search Projects" · "Find issues and pages across all your projects." |
| Exact key typed (e.g. `mob-4`) and the issue exists | A top section "Go To" with that IssueRow. Return opens it. |
| Results, scope All | Sections **Issues** (n) and **Pages** (n), each capped at 20 rows with a final "Show All 57 Issues" row that switches scope |
| Results, scope Issues or Pages | One section, uncapped |
| Nothing found | `UIContentUnavailableConfiguration.search()` (system text: "No Results for “…”") |

- **Rows:** IssueRow (secondary text includes the status) and PageRow `subtitleCell`. Title matches are **bolded** (font trait, not colour). When the match is in the description or body, the secondary text becomes a snippet with about 40 characters of context: "…download **offline** maps for…".
- **Matching:**
  - Every query word must appear (AND), compared case- and diacritic-insensitively with `localizedStandardRange(of:)`.
  - **Issue fields searched:** key, title, description, label names. **Page fields searched:** title, body.
  - **Relevance tiers:** exact key > title prefix > title contains > label > description or body. Ties go to the most recent `updatedAt`.
  - Typing is debounced by 150 ms. Return runs at once.
- **Recent searches:** saved on Return or when a result is opened. At most 8, deduplicated, per device.
- **Swipe actions:** IssueRow swipes as in §4.1.3, without Top.
- **Context menu:** issue and page menus with previews.
- **Interactions:**
  - Tapping a result pushes it onto the Search stack.
  - Selecting the Search tab with an empty query activates the search field (`isActive = true`, then `becomeFirstResponder()` in `viewDidAppear`).
  - Query, scope and tokens persist while the user switches tabs, and are restored (§3.5).
  - **Keyboard:** ⌘F (global) selects the tab and focuses the field with its text selected. ↓ moves focus from the field into the results. Return opens the "Go To" or sole result. Esc cancels search.
- **Presentation:** —
- **Dark mode and Dynamic Type:** match highlighting uses weight, so it works in both appearances and with Increase Contrast. Tokens and the scope bar scale with Dynamic Type (system).

---

## 5. ASCII wireframes

### 5.1 Legend

Every wireframe assumes today is **Sunday 29 November 2026** and uses the seed data in §9. Widths are schematic, not to scale.

| Glyph | Meaning | Glyph | Meaning |
|---|---|---|---|
| `[▣]` | project tile (symbol on colour) | `⋯` | `ellipsis.circle` menu button |
| `☑` `✱` `⚑` | Task / Bug / Story type symbol | `+` | add button |
| `○` `◐` `✓` | To Do / In Progress / Done | `☰` | filter menu button (`line.3.horizontal.decrease.circle`) |
| `!` `!!` `!!!` | Low / Medium / High priority | `⌕` | search |
| `(AS)` `Ⓐ` | initials avatar | `◷` | Recent tab (`clock`) |
| `›` | disclosure indicator | `⌄` `›` on parents | outline disclosure (expanded / collapsed) |
| `⌃⌄` | pop-up menu accessory | `▦` | calendar / date |
| `▤` | page (`doc.text`) | `▥` `≡` `❐` | Board / Backlog / Pages rows |
| `[a▪\|b]` | segmented control, ▪ = selected | `░` | dimmed or peeking content |
| `\|` in text | insertion point | `▍` | selected sidebar row |

### 5.2 iPhone (compact)

#### 5.2.1 iPhone: Projects List

```text
┌────────────────────────────────────┐
│  9:41                     ▂▄▆ ▭    │
│                            ⋯    +  │
│ Projects                           │
│                                    │
│ ┌────────────────────────────────┐ │
│ │[▣] Mobile App            6  ›  │ │
│ │    MOB                         │ │
│ │ ───────────────────────────────│ │
│ │[▣] Website Relaunch      4  ›  │ │
│ │    WEB                         │ │
│ │ ───────────────────────────────│ │
│ │[▣] Home Renovation       3  ›  │ │
│ │    HOME                        │ │
│ └────────────────────────────────┘ │
│   3 projects · On this iPhone      │
│                                    │
│                                    │
│                                    │
├────────────────────────────────────┤
│ [▣ Projects]   ◷ Recent   ⌕ Search │
└────────────────────────────────────┘
```

`⋯` menu: Edit List · Archived Projects · Settings…. Swipe a row left for **Archive** or **Edit**. Long-press a row for its context menu, or drag it to reorder.

#### 5.2.2 iPhone: Project Home

```text
┌────────────────────────────────────┐
│  9:41                     ▂▄▆ ▭    │
│ ‹ Projects                 +   ⋯   │
│ Mobile App                         │
│ ┌────────────────────────────────┐ │
│ │[▣] Native iOS app for the      │ │
│ │    Trailhead hiking guide.     │ │
│ │    3 of 9 done · 1 due soon    │ │
│ │████████████░░░░░░░░░░░░░░░░░░  │ │
│ └────────────────────────────────┘ │
│ ┌────────────────────────────────┐ │
│ │▥  Board                   9 ›  │ │
│ │ ───────────────────────────────│ │
│ │≡  Backlog                 6 ›  │ │
│ │ ───────────────────────────────│ │
│ │❐  Pages                   8 ›  │ │
│ └────────────────────────────────┘ │
│   DUE SOON                         │
│ ┌────────────────────────────────┐ │
│ │✱ VoiceOver reads km…  !! (DP)› │ │
│ │  MOB-5 · In Progress · Thu     │ │
│ │ ───────────────────────────────│ │
│ │⚑ Offline map downl… !!! (AS)›  │ │
│ │  MOB-4 · In Progress · 12 Dec  │ │
│ └────────────────────────────────┘ │
│   IN PROGRESS · RECENT PAGES ↓     │
├────────────────────────────────────┤
│ [▣ Projects]   ◷ Recent   ⌕ Search │
└────────────────────────────────────┘
```

`+` menu: New Issue · New Page. `⋯` menu: Edit Project… · Archive Project. The In Progress and Recent Pages sections continue below the fold.

#### 5.2.3 iPhone: Board (one column paged into view)

```text
┌────────────────────────────────────┐
│  9:41                     ▂▄▆ ▭    │
│ ‹  [To Do|▪In Progress|Done]   ☰   │
│                                    │
│ ░│ ◐ In Progress   2          + │░ │
│ ░│ ┌──────────────────────────┐ │░ │
│ ░│ │ ⚑ MOB-4              !!! │ │░ │
│ ░│ │ Offline map downloads    │ │░ │
│ ░│ │ for saved trails         │ │░ │
│ ░│ │ #performance ▦12 Dec (AS)│ │░ │
│ ░│ └──────────────────────────┘ │░ │
│ ░│ ┌──────────────────────────┐ │░ │
│ ░│ │ ✱ MOB-5               !! │ │░ │
│ ░│ │ VoiceOver reads distance │ │░ │
│ ░│ │ as "km"                  │ │░ │
│ ░│ │ #accessibility ▦Thu  (DP)│ │░ │
│ ░│ └──────────────────────────┘ │░ │
│ ░│                              │░ │
│ ░│                              │░ │
│ ‹ To Do peeks       Done peeks ›   │
├────────────────────────────────────┤
│ [▣ Projects]   ◷ Recent   ⌕ Search │
└────────────────────────────────────┘
```

Column edges are drawn only for clarity: columns have no fill. `░` is the neighbouring column peeking in (`.groupPagingCentered`). The segmented title control tracks the centred column, and tapping a segment pages to it. Long-press a card for its menu (**Status ▸** moves it), or drag it toward the screen edge to page to the next column and drop it there.

#### 5.2.4 iPhone: Backlog (quick add active)

```text
┌────────────────────────────────────┐
│  9:41                     ▂▄▆ ▭    │
│ ‹ Mobile App     Select   ☰    +   │
│ Backlog                            │
│ ⚑ Offline map downl…  !!! (AS) ›   │
│   MOB-4 · In Progress · 12 Dec     │
│ ─────────────────────────────────  │
│ ✱ VoiceOver reads km…  !! (DP) ›   │
│   MOB-5 · In Progress · Thu        │
│ ─────────────────────────────────  │
│ ⚑ Ask for location o…  !!      ›   │
│   MOB-6 · #onboarding              │
│ ─────────────────────────────────  │
│ ☑ Dynamic Type in tr…  !! (DP) ›   │
│   MOB-7 · #accessibility           │
│ ─────────────────────────────────  │
│ ✱ Elevation chart cl…  !       ›   │
│   MOB-8 · #accessibility #ipad     │
│ ─────────────────────────────────  │
│ ☐ Pin trails to Home Sc|      ⓘ    │
│ ─────────────────────────────────  │
│ [Q W E R T Y U I O P]  keyboard    │
├────────────────────────────────────┤
│ [▣ Projects]   ◷ Recent   ⌕ Search │
└────────────────────────────────────┘
```

Swipe right for **Start** or **Done**, left for **Delete** or **Top**. Long-press and drag to reorder. **Select** enters multi-select: the tab bar hides and a toolbar appears with `Move ▸ · Priority ▸ · Assignee ▸ · Delete (trash)`.

#### 5.2.5 iPhone: Issue Detail

```text
┌────────────────────────────────────┐
│  9:41                     ▂▄▆ ▭    │
│ ‹ Board         MOB-4     Edit ⋯   │
│ ┌────────────────────────────────┐ │
│ │⚑ Offline map downloads for     │ │
│ │  saved trails                  │ │
│ │  Story · Mobile App            │ │
│ └────────────────────────────────┘ │
│   DETAILS                          │
│ ┌────────────────────────────────┐ │
│ │◐ Status       In Progress ⌃⌄   │ │
│ │ ───────────────────────────────│ │
│ │!!! Priority          High ⌃⌄   │ │
│ │ ───────────────────────────────│ │
│ │⚑ Type               Story ⌃⌄   │ │
│ │ ───────────────────────────────│ │
│ │Ⓐ Assignee       Ana Silva ⌃⌄   │ │
│ │ ───────────────────────────────│ │
│ │# Labels      #performance  ›   │ │
│ │ ───────────────────────────────│ │
│ │▦ Due Date      [12 Dec 2026] ⊗ │ │
│ └────────────────────────────────┘ │
│   DESCRIPTION                      │
│ ┌────────────────────────────────┐ │
│ │Let hikers save a trail's map   │ │
│ │tiles to use with no signal.    │ │
│ │Acceptance criteria   (H2)      │ │
│ │• Download from trail detail    │ │
│ │• Blocked by MOB-3   (link)     │ │
│ └────────────────────────────────┘ │
│   Created 8 Nov · Updated 2h ago   │
├────────────────────────────────────┤
│ [▣ Projects]   ◷ Recent   ⌕ Search │
└────────────────────────────────────┘
```

`⌃⌄` marks a `.popUpMenu` accessory: tapping anywhere on the row opens the menu. Below the fold is a **Delete Issue** row. The `⋯` menu holds: Copy Issue ID · Share… · Delete Issue.

#### 5.2.6 iPhone: Issue Editor (page sheet, large detent)

```text
┌────────────────────────────────────┐
│░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░│
│ Cancel       New Issue        Add  │
│ ┌────────────────────────────────┐ │
│ │Pin trails to Home Screen|      │ │
│ │ ───────────────────────────────│ │
│ │[ ▪Task  |   Bug   |  Story  ]  │ │
│ └────────────────────────────────┘ │
│   DESCRIPTION                      │
│ ┌────────────────────────────────┐ │
│ │Add a description               │ │
│ │                                │ │
│ │                                │ │
│ └────────────────────────────────┘ │
│   Markdown supported: **bold**…    │
│   DETAILS                          │
│ ┌────────────────────────────────┐ │
│ │[▪To Do | In Progress | Done ]  │ │
│ │ ───────────────────────────────│ │
│ │Priority              None ⌃⌄   │ │
│ │ ───────────────────────────────│ │
│ │Assignee        Unassigned ⌃⌄   │ │
│ │ ───────────────────────────────│ │
│ │Labels                None  ›   │ │
│ │ ───────────────────────────────│ │
│ │Due Date                 (◯  )  │ │
│ └────────────────────────────────┘ │
├────────────────────────────────────┤
│ Aa▾ B I </> • 1. ☑ ⛓ #▾      ⌄     │
├────────────────────────────────────┤
│ [ q w e r t y u i o p ] keyboard   │
└────────────────────────────────────┘
```

The bar above the keyboard is the formatting bar, an `inputAccessoryView` that applies to the focused text view. While the sheet is dirty, swiping it down shows **Discard Changes** / **Keep Editing**.

#### 5.2.7 iPhone: Pages

```text
┌────────────────────────────────────┐
│  9:41                     ▂▄▆ ▭    │
│ ‹ Mobile App           Edit    +   │
│ Pages                              │
│   RECENT                           │
│ ┌────────────────────────────────┐ │
│ │▤ Offline Maps               ›  │ │
│ │  Updated 2 days ago            │ │
│ │ ───────────────────────────────│ │
│ │▤ Release Plan               ›  │ │
│ │  Updated 5 days ago            │ │
│ └────────────────────────────────┘ │
│   ALL PAGES                        │
│ ┌────────────────────────────────┐ │
│ │▤ Product Brief             ⌄   │ │
│ │ ───────────────────────────────│ │
│ │    ▤ Personas                  │ │
│ │ ───────────────────────────────│ │
│ │    ▤ Release Plan              │ │
│ │ ───────────────────────────────│ │
│ │▤ Architecture              ⌄   │ │
│ │ ───────────────────────────────│ │
│ │    ▤ Data Model                │ │
│ │ ───────────────────────────────│ │
│ │    ▤ Offline Maps              │ │
│ │ ───────────────────────────────│ │
│ │▤ Meeting Notes             ›   │ │
│ └────────────────────────────────┘ │
├────────────────────────────────────┤
│ [▣ Projects]   ◷ Recent   ⌕ Search │
└────────────────────────────────────┘
```

`⌄` / `›` on parent rows is the outline disclosure (`style: .cell`): only the chevron expands, and tapping the row opens the page. Swipe right for **New Child**, left for **Delete**. Drag onto a row to nest the page under it.

#### 5.2.8 iPhone: Page, read mode

```text
┌────────────────────────────────────┐
│  9:41                     ▂▄▆ ▭    │
│ ‹ Pages   Offline Maps ⌄   ⋯ Edit  │
│                                    │
│ Mobile App › Architecture ›        │
│ Updated 2 days ago                 │
│                                    │
│ Goal                         (H2)  │
│ Hikers can open a saved trail's    │
│ map with no signal.                │
│                                    │
│ Approach                     (H2)  │
│ • Download tiles per trail;        │
│   MOB-4 tracks the work.  (link)   │
│ • Cap storage at 500 MB.           │
│                                    │
│ Open questions               (H3)  │
│ ☐ Pre-fetch nearby trails?         │
│ ☑ Use a background URLSession      │
│                                    │
│                                    │
├────────────────────────────────────┤
│ [▣ Projects]   ◷ Recent   ⌕ Search │
└────────────────────────────────────┘
```

Tap the title (`⌄`) for its menu: Rename (renames inline in the bar) · Move… · Share… · Find in Page.

#### 5.2.9 iPhone: Page, edit mode

```text
┌────────────────────────────────────┐
│  9:41                     ▂▄▆ ▭    │
│ Cancel   Offline Maps ⌄     Done   │
│ ## Goal                            │
│ Hikers can open a saved trail's    │
│ map with no signal.|               │
│                                    │
│ ## Approach                        │
│ - Download tiles per trail;        │
│   MOB-4 tracks the work.           │
│ - Cap storage at 500 MB.           │
│                                    │
│ ### Open questions                 │
│ - [ ] Pre-fetch nearby trails?     │
├────────────────────────────────────┤
│ Aa▾ B I </> • 1. ☑ ⛓ #▾      ⌄     │
├────────────────────────────────────┤
│  q  w  e  r  t  y  u  i  o  p      │
│   a  s  d  f  g  h  j  k  l        │
│  ⇧  z  x  c  v  b  n  m    ⌫       │
│  123  ☺      space     return      │
└────────────────────────────────────┘
```

The back button is hidden and swipe-back is disabled while editing. **Done** saves, **Cancel** asks before discarding.

#### 5.2.10 iPhone: Search (All scope, project token)

```text
┌────────────────────────────────────┐
│  9:41                     ▂▄▆ ▭    │
│ Search                             │
│ ⌕ [▣ Mobile App] offline ⊗ Cancel  │
│ [  ▪All   |  Issues  |  Pages  ]   │
│  ISSUES (2)                        │
│ ⚑ *Offline* map dow…  !!! (AS) ›   │
│   MOB-4 · In Progress · 12 Dec     │
│ ─────────────────────────────────  │
│ ✱ Elevation chart cl…  !       ›   │
│   …still clips *offline* when…     │
│ ─────────────────────────────────  │
│  PAGES (2)                         │
│ ▤ *Offline* Maps               ›   │
│   Architecture · Updated 2d ago    │
│ ─────────────────────────────────  │
│ ▤ Release Plan                 ›   │
│   …ship *offline* maps in 1.1…     │
│ ─────────────────────────────────  │
│                                    │
├────────────────────────────────────┤
│  ▣ Projects   ◷ Recent  [⌕ Search] │
└────────────────────────────────────┘
```

`*offline*` stands for bold match highlighting. Typing `mob` offers the suggestion “Mobile App · Project · MOB”, which becomes the token shown. With an empty query the screen shows Recent Searches.


### 5.3 iPad (regular, 11-inch landscape)

#### 5.3.1 iPad: sidebar and Project Home

```text
┌──────────────────────────────────────────────────────────────────────────────────────────────────────┐
│ 9:41  Sun 29 Nov                                                                             100% ▭  │
├──────────────────────────────────────────────────────────────────────────────────────────────────────┤
│ ⊟                        │                                                         +      ⋯          │
│                          │  Mobile App                                                               │
│  ⌕ Search                │         ┌──────────────────────────────────────────────────────┐          │
│  ◷ Recent                │         │[▣] Native iOS app for the Trailhead hiking guide.    │          │
│                          │         │    3 of 9 done · 1 due soon                          │          │
│  PROJECTS             ⌄  │         │████████████████░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░    │          │
│▍[▣] Mobile App           │         └──────────────────────────────────────────────────────┘          │
│▍    MOB                  │         ┌──────────────────────────────────────────────────────┐          │
│ [▣] Website Relaunch     │         │▥  Board                                         9 ›  │          │
│     WEB                  │         │ ─────────────────────────────────────────────────────│          │
│ [▣] Home Renovation  (1) │         │≡  Backlog                                       6 ›  │          │
│     HOME                 │         │ ─────────────────────────────────────────────────────│          │
│  + New Project           │         │❐  Pages                                         8 ›  │          │
│                          │         └──────────────────────────────────────────────────────┘          │
│  ⚙ Settings              │           DUE SOON                                                        │
│                          │         ┌──────────────────────────────────────────────────────┐          │
│                          │         │✱ VoiceOver reads distance as "km"     !!  (DP)  ›    │          │
│  ▯ On This Device        │         │  MOB-5 · In Progress · Due Thu                       │          │
│    3 projects            │         │ ─────────────────────────────────────────────────────│          │
│                          │         │⚑ Offline map downloads for saved trails !!! (AS) ›   │          │
│                          │         │  MOB-4 · In Progress · Due 12 Dec                    │          │
│                          │         └──────────────────────────────────────────────────────┘          │
│                          │           IN PROGRESS · RECENT PAGES ↓                                    │
└──────────────────────────────────────────────────────────────────────────────────────────────────────┘
```

With the sidebar visible, Project Home is the root of the stack, so it has no back button. Content uses readable-width insets. `(1)` is the tab's `badgeValue`: one overdue issue. ⌃⌘S or `⊟` hides the sidebar (see 5.3.2).

#### 5.3.2 iPad: floating tab bar (sidebar hidden) and Projects List

```text
┌──────────────────────────────────────────────────────────────────────────────────────────────────────┐
│ 9:41  Sun 29 Nov                                                                             100% ▭  │
├──────────────────────────────────────────────────────────────────────────────────────────────────────┤
│ ⊟                  ╭───────────────────────────────────────────────╮               ⋯     +           │
│                    │ [Projects]    Recent    [▣] Mobile App     ⌕  │                                 │
│                    ╰───────────────────────────────────────────────╯                                 │
│  Projects                                                                                            │
│                 ┌──────────────────────────────────────────────────────────────────┐                 │
│                 │[▣] Mobile App                                            6  ›    │                 │
│                 │    MOB                                                           │                 │
│                 │ ─────────────────────────────────────────────────────────────────│                 │
│                 │[▣] Website Relaunch                                      4  ›    │                 │
│                 │    WEB                                                           │                 │
│                 │ ─────────────────────────────────────────────────────────────────│                 │
│                 │[▣] Home Renovation                                       3  ›    │                 │
│                 │    HOME                                                          │                 │
│                 └──────────────────────────────────────────────────────────────────┘                 │
│                   3 projects · On this iPad                                                          │
│                                                                                                      │
│                                                                                                      │
│                                                                                                      │
└──────────────────────────────────────────────────────────────────────────────────────────────────────┘
```

The iPadOS 18 floating tab bar shows **Projects · Recent · Search**. Here the user has also pinned **Mobile App** through tab customization (project tabs are `.optional`). Selecting a project pushes Project Home over this list, with back title “Projects”.

#### 5.3.3 iPad: Board (three columns side by side)

```text
┌──────────────────────────────────────────────────────────────────────────────────────────────────────┐
│ 9:41  Sun 29 Nov                                                                             100% ▭  │
├──────────────────────────────────────────────────────────────────────────────────────────────────────┤
│ ⊟                        │ ‹ Mobile App                   Board                          +      ☰    │
│                          │                                                                           │
│  ⌕ Search                │ ○ To Do          4   +  ◐ In Progress    2   +  ✓ Done           3   +    │
│  ◷ Recent                │ ┌─────────────────────┐ ┌─────────────────────┐ ┌─────────────────────┐   │
│                          │ │⚑ MOB-6            !!│ │⚑ MOB-4           !!!│ │⚑ MOB-1            !!│   │
│  PROJECTS             ⌄  │ │Ask for location only│ │Offline map downloads│ │Trail list loads from│   │
│▍[▣] Mobile App           │ │when the map opens   │ │for saved trails     │ │bundled dataset      │   │
│▍    MOB                  │ │#onboarding          │ │#performance         │ │#performance    (AS) │   │
│ [▣] Website Relaunch     │ └─────────────────────┘ │▦ 12 Dec         (AS)│ └─────────────────────┘   │
│     WEB                  │ ┌─────────────────────┐ └─────────────────────┘ ┌─────────────────────┐   │
│ [▣] Home Renovation  (1) │ │☑ MOB-7            !!│ ┌─────────────────────┐ │☑ MOB-2             !│   │
│     HOME                 │ │Support Dynamic Type │ │✱ MOB-5            !!│ │App icon and launch  │   │
│  + New Project           │ │in trail header      │ │VoiceOver reads      │ │screen               │   │
│                          │ │#accessibility  (DP) │ │distance as "km"     │ │#design         (CM) │   │
│  ⚙ Settings              │ └─────────────────────┘ │#accessibility       │ └─────────────────────┘   │
│                          │ ┌─────────────────────┐ │▦ Thu            (DP)│ ┌─────────────────────┐   │
│                          │ │✱ MOB-8             !│ └─────────────────────┘ │✱ MOB-3           !!!│   │
│  ▯ On This Device        │ │Elevation chart clips│                         │Map pins vanish after│   │
│    3 projects            │ │at largest text size │                         │rotating iPad        │   │
│                          │ │#accessibility #ipad │                         │#ipad           (BO) │   │
│                          │ └─────────────────────┘                         └─────────────────────┘   │
│                          │ (MOB-9 below the fold)                                                    │
└──────────────────────────────────────────────────────────────────────────────────────────────────────┘
```

Each column scrolls on its own. Drag a card between columns, or use **Status ▸** in its context menu. With a hardware keyboard, Tab moves between columns, arrow keys move between cards, and ⌥⌘← / ⌥⌘→ move the focused card to the neighbouring status. If three 260 pt columns don't fit (portrait with the sidebar), the board scrolls horizontally.

#### 5.3.4 iPad: Backlog

```text
┌──────────────────────────────────────────────────────────────────────────────────────────────────────┐
│ 9:41  Sun 29 Nov                                                                             100% ▭  │
├──────────────────────────────────────────────────────────────────────────────────────────────────────┤
│ ⊟                        │ ‹ Mobile App                                       Select     ☰      +    │
│                          │  Backlog                                                                  │
│  ⌕ Search                │  ⚑ Offline map downloads for saved trails                 !!!  (AS)  ›    │
│  ◷ Recent                │    MOB-4 · In Progress · Due 12 Dec · #performance                        │
│                          │  ───────────────────────────────────────────────────────────────────────  │
│  PROJECTS             ⌄  │  ✱ VoiceOver reads distance as "km" instead of "kilometres"  !!  (DP) ›   │
│▍[▣] Mobile App           │    MOB-5 · In Progress · Due Thu · #accessibility                         │
│▍    MOB                  │  ───────────────────────────────────────────────────────────────────────  │
│ [▣] Website Relaunch     │  ⚑ Onboarding: ask for location only when the map opens  !!         ›     │
│     WEB                  │    MOB-6 · #onboarding                                                    │
│ [▣] Home Renovation  (1) │  ───────────────────────────────────────────────────────────────────────  │
│     HOME                 │  ☑ Support Dynamic Type in trail detail header           !!   (DP)  ›     │
│  + New Project           │    MOB-7 · #accessibility                                                 │
│                          │  ───────────────────────────────────────────────────────────────────────  │
│  ⚙ Settings              │  ✱ Elevation chart clips at largest text size            !          ›     │
│                          │    MOB-8 · #accessibility #ipad                                           │
│                          │  ───────────────────────────────────────────────────────────────────────  │
│  ▯ On This Device        │  ☑ Add keyboard shortcuts for map zoom on iPad           !    (BO)  ›     │
│    3 projects            │    MOB-9 · #ipad                                                          │
│                          │  ───────────────────────────────────────────────────────────────────────  │
│                          │                       6 issues · 2 in progress                            │
└──────────────────────────────────────────────────────────────────────────────────────────────────────┘
```

A plain list at full width. Hold ⌘ to see the HUD of Backlog commands: Move Up / Down (⌥⌘↑ / ⌥⌘↓), Set Status (⌥⌘1–3), New Issue (⌘N). A two-finger pan down the rows starts multi-select.

#### 5.3.5 iPad: Issue Detail

```text
┌──────────────────────────────────────────────────────────────────────────────────────────────────────┐
│ 9:41  Sun 29 Nov                                                                             100% ▭  │
├──────────────────────────────────────────────────────────────────────────────────────────────────────┤
│ ⊟                        │ ‹ Board                           MOB-4                     Edit     ⋯    │
│                          │         ┌──────────────────────────────────────────────────────┐          │
│  ⌕ Search                │         │⚑ Offline map downloads for saved trails              │          │
│  ◷ Recent                │         │  Story · Mobile App                                  │          │
│                          │         └──────────────────────────────────────────────────────┘          │
│  PROJECTS             ⌄  │           DETAILS                                                         │
│▍[▣] Mobile App           │         ┌──────────────────────────────────────────────────────┐          │
│▍    MOB                  │         │◐ Status                            In Progress ⌃⌄    │          │
│ [▣] Website Relaunch     │         │ ─────────────────────────────────────────────────────│          │
│     WEB                  │         │!!! Priority                               High ⌃⌄    │          │
│ [▣] Home Renovation  (1) │         │ ─────────────────────────────────────────────────────│          │
│     HOME                 │         │⚑ Type                                    Story ⌃⌄    │          │
│  + New Project           │         │ ─────────────────────────────────────────────────────│          │
│                          │         │Ⓐ Assignee                            Ana Silva ⌃⌄    │          │
│  ⚙ Settings              │         │ ─────────────────────────────────────────────────────│          │
│                          │         │# Labels                          #performance   ›    │          │
│                          │         │ ─────────────────────────────────────────────────────│          │
│  ▯ On This Device        │         │▦ Due Date                       [12 Dec 2026]  ⊗     │          │
│    3 projects            │         └──────────────────────────────────────────────────────┘          │
│                          │           DESCRIPTION                                                     │
│                          │         ┌──────────────────────────────────────────────────────┐          │
│                          │         │Let hikers save a trail's map tiles to use with no    │          │
│                          │         │signal.                                               │          │
│                          │         │Acceptance criteria                          (H2)     │          │
│                          │         │• Download from trail detail; show progress           │          │
│                          │         │• Blocked by MOB-3                         (link)     │          │
│                          │         └──────────────────────────────────────────────────────┘          │
│                          │           Created 8 Nov · Updated 2 hours ago                             │
└──────────────────────────────────────────────────────────────────────────────────────────────────────┘
```

Tapping the Labels row opens the Labels Picker as a popover anchored to the row. On iPhone the same picker appears as a sheet with medium and large detents.

#### 5.3.6 iPad: Issue Editor (form sheet, hardware keyboard)

```text
┌──────────────────────────────────────────────────────────────────────────────────────────────────────┐
│ 9:41  Sun 29 Nov                                                                             100% ▭  │
├──────────────────────────────────────────────────────────────────────────────────────────────────────┤
│░░░░░░░░░░░░░░░░░░░░░░░ ┌────────────────────────────────────────────────────┐ ░░░░░░░░░░░░░░░░░░░░░░░│
│░░░░░░░░░░░░░░░░░░░░░░░ │Cancel              Edit MOB-4                 Done │ ░░░░░░░░░░░░░░░░░░░░░░░│
│░░░░░░░░░░░░░░░░░░░░░░░ │ ───────────────────────────────────────────────────│ ░░░░░░░░░░░░░░░░░░░░░░░│
│░░░░░░░░░░░░░░░░░░░░░░░ │Offline map downloads for saved trails              │ ░░░░░░░░░░░░░░░░░░░░░░░│
│░░░░░░░░░░░░░░░░░░░░░░░ │ ───────────────────────────────────────────────────│ ░░░░░░░░░░░░░░░░░░░░░░░│
│░░░░░░░░░░░░░░░░░░░░░░░ │[   Task    |    Bug    |  ▪Story   ]               │ ░░░░░░░░░░░░░░░░░░░░░░░│
│░░░░░░░░░░░░░░░░░░░░░░░ │DESCRIPTION                                         │ ░░░░░░░░░░░░░░░░░░░░░░░│
│░░░░░░░░░░░░░░░░░░░░░░░ │Let hikers save a trail's map tiles to use with     │ ░░░░░░░░░░░░░░░░░░░░░░░│
│░░░░░░░░░░░░░░░░░░░░░░░ │no signal.                                          │ ░░░░░░░░░░░░░░░░░░░░░░░│
│░░░░░░░░░░░░░░░░░░░░░░░ │                                                    │ ░░░░░░░░░░░░░░░░░░░░░░░│
│░░░░░░░░░░░░░░░░░░░░░░░ │## Acceptance criteria                              │ ░░░░░░░░░░░░░░░░░░░░░░░│
│░░░░░░░░░░░░░░░░░░░░░░░ │- Download from trail detail; show progress|        │ ░░░░░░░░░░░░░░░░░░░░░░░│
│░░░░░░░░░░░░░░░░░░░░░░░ │- Blocked by MOB-3                                  │ ░░░░░░░░░░░░░░░░░░░░░░░│
│░░░░░░░░░░░░░░░░░░░░░░░ │DETAILS                                             │ ░░░░░░░░░░░░░░░░░░░░░░░│
│░░░░░░░░░░░░░░░░░░░░░░░ │[ To Do  |▪In Progress |  Done  ]                   │ ░░░░░░░░░░░░░░░░░░░░░░░│
│░░░░░░░░░░░░░░░░░░░░░░░ │ ───────────────────────────────────────────────────│ ░░░░░░░░░░░░░░░░░░░░░░░│
│░░░░░░░░░░░░░░░░░░░░░░░ │Priority                                High ⌃⌄     │ ░░░░░░░░░░░░░░░░░░░░░░░│
│░░░░░░░░░░░░░░░░░░░░░░░ │ ───────────────────────────────────────────────────│ ░░░░░░░░░░░░░░░░░░░░░░░│
│░░░░░░░░░░░░░░░░░░░░░░░ │Assignee                           Ana Silva ⌃⌄     │ ░░░░░░░░░░░░░░░░░░░░░░░│
│░░░░░░░░░░░░░░░░░░░░░░░ │ ───────────────────────────────────────────────────│ ░░░░░░░░░░░░░░░░░░░░░░░│
│░░░░░░░░░░░░░░░░░░░░░░░ │Due Date                                  (◉ )      │ ░░░░░░░░░░░░░░░░░░░░░░░│
│░░░░░░░░░░░░░░░░░░░░░░░ │[        December 2026 inline calendar        ]     │ ░░░░░░░░░░░░░░░░░░░░░░░│
│░░░░░░░░░░░░░░░░░░░░░░░ └────────────────────────────────────────────────────┘ ░░░░░░░░░░░░░░░░░░░░░░░│
│░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░│
│░░░░░░░░░░░░░░░░░░░░░░░╭──────────────────────────────────────────────────────╮░░░░░░░░░░░░░░░░░░░░░░░│
│░░░░░░░░░░░░░░░░░░░░░░░│ ↶ ↷ ⎘ │ Aa▾  B  I  </>  •  1.  ☑  ⛓  #▾ │ ⌨          │░░░░░░░░░░░░░░░░░░░░░░░│
│░░░░░░░░░░░░░░░░░░░░░░░╰──────────────────────────────────────────────────────╯░░░░░░░░░░░░░░░░░░░░░░░│
└──────────────────────────────────────────────────────────────────────────────────────────────────────┘
```

A `.formSheet` over the dimmed board. With a hardware keyboard, the formatting items sit in the floating shortcuts bar (`inputAssistantItem` groups) next to the system undo, redo and paste. The section-header lines are simplified: on screen they are real inset-grouped sections. ⌘↩ saves, Esc cancels.

#### 5.3.7 iPad: Pages

```text
┌──────────────────────────────────────────────────────────────────────────────────────────────────────┐
│ 9:41  Sun 29 Nov                                                                             100% ▭  │
├──────────────────────────────────────────────────────────────────────────────────────────────────────┤
│ ⊟                        │ ‹ Mobile App                                          Edit         +      │
│                          │  Pages                                                                    │
│  ⌕ Search                │           RECENT                                                          │
│  ◷ Recent                │         ┌──────────────────────────────────────────────────────┐          │
│                          │         │▤ Offline Maps                                   ›    │          │
│  PROJECTS             ⌄  │         │  Updated 2 days ago                                  │          │
│▍[▣] Mobile App           │         │ ─────────────────────────────────────────────────────│          │
│▍    MOB                  │         │▤ Release Plan                                   ›    │          │
│ [▣] Website Relaunch     │         │  Updated 5 days ago                                  │          │
│     WEB                  │         └──────────────────────────────────────────────────────┘          │
│ [▣] Home Renovation  (1) │           ALL PAGES                                                       │
│     HOME                 │         ┌──────────────────────────────────────────────────────┐          │
│  + New Project           │         │▤ Product Brief                                  ⌄    │          │
│                          │         │ ─────────────────────────────────────────────────────│          │
│  ⚙ Settings              │         │    ▤ Personas                                        │          │
│                          │         │ ─────────────────────────────────────────────────────│          │
│                          │         │    ▤ Release Plan                                    │          │
│  ▯ On This Device        │         │ ─────────────────────────────────────────────────────│          │
│    3 projects            │         │▤ Architecture                                   ⌄    │          │
│                          │         │ ─────────────────────────────────────────────────────│          │
│                          │         │    ▤ Data Model                                      │          │
│                          │         │ ─────────────────────────────────────────────────────│          │
│                          │         │    ▤ Offline Maps                                    │          │
│                          │         │ ─────────────────────────────────────────────────────│          │
│                          │         │▤ Meeting Notes                                  ›    │          │
│                          │         └──────────────────────────────────────────────────────┘          │
└──────────────────────────────────────────────────────────────────────────────────────────────────────┘
```

Drag pages to reorder them among their siblings. Hover over the middle of a row to nest the dragged page under it.

#### 5.3.8 iPad: Page, read mode (editor nav style, Pages popover open)

```text
┌──────────────────────────────────────────────────────────────────────────────────────────────────────┐
│ 9:41  Sun 29 Nov                                                                             100% ▭  │
├──────────────────────────────────────────────────────────────────────────────────────────────────────┤
│ ⊟                        │ ‹  ☷  Offline Maps ⌄                                       ⋯     Edit     │
│                          │     ▲                                                                     │
│  ⌕ Search                │  ┌──┴──────────────────────────┐ Architecture ›                           │
│  ◷ Recent                │  │ Pages                       │                                          │
│                          │  │ ▤ Product Brief          ›  │ Goal                                     │
│  PROJECTS             ⌄  │  │ ▤ Architecture           ⌄  │ map with no signal, so they can keep     │
│▍[▣] Mobile App           │  │     ▤ Data Model            │ navigating when coverage drops.          │
│▍    MOB                  │  │   ▍ ▤ Offline Maps          │                                          │
│ [▣] Website Relaunch     │  │ ▤ Meeting Notes          ›  │ Approach                                 │
│     WEB                  │  │                             │ s per trail from the bundled style;      │
│ [▣] Home Renovation  (1) │  └─────────────────────────────┘ cks the work.                            │
│     HOME                 │             • Cap storage at 500 MB; oldest trails are evicted first.     │
│  + New Project           │                                                                           │
│                          │             Open questions                                                │
│  ⚙ Settings              │             ☐ Pre-fetch neighbouring trails?                              │
│                          │             ☑ Use a background URLSession                                 │
│                          │                                                                           │
│  ▯ On This Device        │             Child Pages                                                   │
│    3 projects            │             (none)                                                        │
└──────────────────────────────────────────────────────────────────────────────────────────────────────┘
```

`navigationItem.style = .editor` puts the title at the leading edge. `☷` (`list.bullet.indent`) opens the Pages Tree as a popover over the page text, with the current page marked `▍`. In compact widths it adapts to a sheet. Tapping the title opens its menu: Rename · Move… · Share… · Find in Page.

#### 5.3.9 iPad: Page, edit mode

```text
┌──────────────────────────────────────────────────────────────────────────────────────────────────────┐
│ 9:41  Sun 29 Nov                                                                             100% ▭  │
├──────────────────────────────────────────────────────────────────────────────────────────────────────┤
│ ⊟                        │ Cancel   Offline Maps ⌄                 ↶   ↷                      Done   │
│                          │                                                                           │
│  ⌕ Search                │             ## Goal                                                       │
│  ◷ Recent                │             Hikers can open a saved trail's map with no signal, so they   │
│                          │             can keep navigating when coverage drops.                      │
│  PROJECTS             ⌄  │                                                                           │
│▍[▣] Mobile App           │             ## Approach                                                   │
│▍    MOB                  │             - Download tiles per trail from the bundled style;            │
│ [▣] Website Relaunch     │               MOB-4 tracks the work.                                      │
│     WEB                  │             - Cap storage at 500 MB; oldest trails are evicted first.|    │
│ [▣] Home Renovation  (1) │                                                                           │
│     HOME                 │             ### Open questions                                            │
│  + New Project           │             - [ ] Pre-fetch neighbouring trails?                          │
│                          │             - [x] Use a background URLSession                             │
│  ⚙ Settings              │                                                                           │
│                          │                                                                           │
│                          │                                                                           │
│  ▯ On This Device        │         ╭──────────────────────────────────────────────────────╮          │
│    3 projects            │         │ ↶ ↷ ⎘ │ Aa▾  B  I  </>  •  1.  ☑  ⛓  #▾ │ ⌨          │          │
│                          │         ╰──────────────────────────────────────────────────────╯          │
└──────────────────────────────────────────────────────────────────────────────────────────────────────┘
```

The centre item group holds Undo and Redo (`centerItemGroups`, `.editor` style). ⌘F opens Find and ⌥⌘F Find and Replace, both through the system `UIFindInteraction` bar.

#### 5.3.10 iPad: Search

```text
┌──────────────────────────────────────────────────────────────────────────────────────────────────────┐
│ 9:41  Sun 29 Nov                                                                             100% ▭  │
├──────────────────────────────────────────────────────────────────────────────────────────────────────┤
│ ⊟                        │  Search                                                                   │
│                          │  ┌──────────────────────────────────────────────────────────────────┐     │
│▍ ⌕ Search                │  │ ⌕  [▣ Mobile App]  offline                                     ⊗ │     │
│  ◷ Recent                │  └──────────────────────────────────────────────────────────────────┘     │
│                          │  [          ▪All          |        Issues        |        Pages      ]    │
│  PROJECTS             ⌄  │   ISSUES (2)                                                              │
│ [▣] Mobile App           │  ⚑ *Offline* map downloads for saved trails             !!!  (AS)  ›      │
│     MOB                  │    MOB-4 · Mobile App · In Progress · Due 12 Dec                          │
│ [▣] Website Relaunch     │  ───────────────────────────────────────────────────────────────────────  │
│     WEB                  │  ✱ Elevation chart clips at largest text size           !          ›      │
│ [▣] Home Renovation  (1) │    MOB-8 · …the chart still clips *offline* when tiles are…               │
│     HOME                 │  ───────────────────────────────────────────────────────────────────────  │
│  + New Project           │   PAGES (2)                                                               │
│                          │  ▤ *Offline* Maps                                                 ›       │
│  ⚙ Settings              │    Mobile App › Architecture · Updated 2 days ago                         │
│                          │  ───────────────────────────────────────────────────────────────────────  │
│                          │  ▤ Release Plan                                                   ›       │
│  ▯ On This Device        │    …we ship *offline* maps in 1.1 once MOB-4 lands…                       │
│    3 projects            │                                                                           │
└──────────────────────────────────────────────────────────────────────────────────────────────────────┘
```

While the user types, iPad shows search suggestions (projects and statuses) in a menu under the field. Choosing one inserts a token. ⌘F focuses the field from anywhere, ↓ moves into the results, and Return opens the top result.


---

## 6. System UX baseline checklist

Each row is a standard behaviour the app relies on, where to test it, and how to tell it works. The **Status** column says whether this design *uses* the behaviour, not whether a given implementation has it yet.

| # | Behaviour | Where to test | Pass when | Status |
|---|---|---|---|---|
| 1 | **Large-title collapse** | Projects, Project Home, Backlog, Pages, Recent, Search, Settings | The large title shrinks into the inline bar on scroll and returns on scroll-to-top. Board, Issue Detail and Page are always inline. | Used |
| 2 | **Interactive swipe back** | Every pushed screen | An edge pan pops interactively and can be cancelled mid-gesture. It is disabled in Page edit mode. | Used |
| 3 | **Tab bar adapts** | Root | iPhone shows the bottom bar. iPad shows the floating top bar ⇄ sidebar through the sidebar button or ⌃⌘S. Re-tapping the selected tab pops to root, then scrolls to top. | Used |
| 4 | **Tab customization and placement** | iPad sidebar edit mode | Project tabs (`.optional`) can be dragged into the floating bar. Settings (`.sidebarOnly`) never shows in a bar. Search (`.pinned`) sits at the trailing end. Customization persists. | Used |
| 5 | **Tab badges and sidebar actions** | Sidebar | The overdue count shows as `badgeValue`. "New Project" shows as a sidebar action row. | Used |
| 6 | **Bar button menus** | `ellipsis.circle`, `plus`, filter | Menus open on tap. `plus` in the Backlog runs its primary action on tap and shows a menu on long-press. | Used |
| 7 | **Title menu and inline rename** | Page | Tapping the title opens Rename, Move…, Share… and Find. Rename edits in place in the bar. | Used |
| 8 | **iPad editor navigation style** | Page (iPad) | The title is leading-aligned, and Undo and Redo appear as centre items in edit mode. | Used |
| 9 | **Sheets and detents** | Editors (`.large`). Labels Picker, Move Page, Pages Tree (`.medium` ⇄ `.large`, grabber) | Dragging the grabber snaps between detents. Scrolling at the top edge expands the sheet. | Used |
| 10 | **Dismiss protection** | Issue Editor, Project Editor | Swipe-down on a dirty sheet is blocked and shows Discard Changes / Keep Editing. | Used |
| 11 | **Popover → sheet adaptation** | Labels Picker, Pages Tree, share sheet, action sheets | Regular width shows a popover with an arrow. Compact shows a sheet with detents. Changing size mid-presentation adapts it live. | Used |
| 12 | **Context menus with previews** | Rows, cards, sidebar, text links | Long-press lifts a preview with a menu. Tapping the preview commits (pushes). Menus have inline sections, submenus, checkmarks and destructive items. | Used |
| 13 | **Multi-item context menu** | Backlog edit mode | Long-pressing a selected row acts on every selected row ("3 Issues"). | Used |
| 14 | **Swipe actions** | Projects, Backlog, Home, Recent, Search, Pages, People, Labels, Archived | Leading and trailing actions work, and a full swipe triggers the first action. | Used |
| 15 | **Drag and drop within app** | Board (between and within columns), Backlog, Pages tree (reorder and nest), Projects list | Lift, move, auto-scroll, drop with animation. Works on iPhone. | Used |
| 16 | **Multi-item drag** | Backlog, Board | Tapping other items during a drag adds them to it. | Used |
| 17 | **Drag between apps** | Backlog (in and out), Board and Pages (out) | Dragging an issue into Notes drops its text. Text dropped onto the Backlog creates issues. | Used |
| 18 | **Spring-loaded expand** | Pages tree | Hovering a drag over a collapsed parent expands it. | Used |
| 19 | **Edit mode** | Backlog, Pages, Projects list | `editButtonItem` / Select toggles. Reorder handles, delete accessories, multi-select, Select All, toolbar. | Used |
| 20 | **Two-finger pan multi-select** | Backlog | A two-finger pan selects a range and enters edit mode. | Used |
| 21 | **Toolbar replaces tab bar** | Backlog edit mode (compact) | `setTabBarHidden(true, animated: true)` and the toolbar animate in, and the reverse on Done. | Used |
| 22 | **Undo and redo** | Every mutation | Shake shows "Undo Move Issue". ⌘Z / ⇧⌘Z and three-finger swipes work. Text undo works inside editors. | Used |
| 23 | **Keyboard shortcuts and HUD** | iPad with hardware keyboard | Holding ⌘ shows the grouped HUD (§4.2). Shortcuts enable and disable per screen. | Used |
| 24 | **Focus navigation** | All lists, board, grids | Arrow keys move focus. Tab moves between groups. Return or Space activates. A halo marks the focused item. | Used |
| 25 | **Esc and ⌘↩** | Sheets, alerts, editors | Esc cancels or dismisses. ⌘↩ triggers the primary action. | Used |
| 26 | **Dynamic Type xS–AX5** | Everywhere | No truncated controls. The layouts listed in §4 adapt: segmented controls become pop-ups, card footers stack, grids drop to 4 columns, board columns widen. | Used |
| 27 | **Large content viewer** | Tab bar and toolbar items at accessibility sizes | Long-pressing a bar item shows the HUD-style enlarged label. | Used (system) |
| 28 | **Dark mode, Increase Contrast** | Everywhere | Only semantic and system colours. Tiles re-render. Nothing stays hard-coded white. | Used |
| 29 | **Reduce Motion, Reduce Transparency** | Board paging, Page mode swap, materials | Programmatic paging and cross-dissolves become instant. System materials go opaque. | Used |
| 30 | **VoiceOver** | Everywhere | Labels and values per §4.1.2. Custom actions for every drag. Headings rotor on pages. Announcements after moves. Columns are semantic groups. | Used |
| 31 | **VoiceOver drag and drop** | Board, Backlog | Drag source and drop point descriptors are offered. | Used |
| 32 | **Voice Control** | Everywhere | Visible labels equal accessibility labels ("Tap New Issue"). Icon-only buttons have names (e.g. "Filter", "More"). | Used |
| 33 | **Full Keyboard Access** | Everywhere | Every control is reachable and operable without touch. | Used |
| 34 | **Multitasking sizes** | iPad: ⅓, ½, ⅔ Split View, Slide Over, Stage Manager | §3.4 holds: no lost drafts, selection or scroll on transition. | Used |
| 35 | **Multiple windows** | iPad | Open in New Window opens the item. Windows update each other live. Window titles show in the switcher. | Used |
| 36 | **State restoration** | Kill the app in the background and relaunch | Same tab, stack, board column, search and unsaved draft come back (§3.5). | Used |
| 37 | **Haptics** | See the table below | Exactly the listed events vibrate. Nothing else does. | Used |
| 38 | **Scroll to top** | Status bar tap | The visible list scrolls to top. On the board only the centred column has `scrollsToTop = true`. | Used |
| 39 | **Search: scopes, tokens, suggestions** | Search | The scope bar shows on activation. Suggestions turn into tokens. `.search()` covers the empty result. Recent searches work. | Used |
| 40 | **Content-unavailable states** | Every list | The configured empty states show and hide as data changes. | Used |
| 41 | **Text: links, find and replace, edit menu, keyboard avoidance** | Issue Detail, Editors, Page | Links route internally. ⌘F, ⌘G and replace work. "Insert Issue Link" appears in the edit menu. The keyboard never hides the caret. Interactive dismissal works. | Used |
| 42 | **Input accessory vs shortcuts bar** | Editors | iPhone uses `inputAccessoryView`. iPad uses the `inputAssistantItem` groups. | Used |
| 43 | **Pointer** | iPad trackpad | Buttons get the system highlight. Cards lift. Rows show hover highlight. | Used |
| 44 | **Date pickers** | Issue Detail (compact), Issue Editor (inline) | The compact picker opens its own popover calendar. The inline calendar appears in place. | Used |
| 45 | **Share sheet** | Issue, Page, Export | Correct item type. Popover anchored on iPad. | Used |
| 46 | **Copy and paste** | Copy Issue ID, Copy Link, multi-line paste into quick add | The pasteboard holds the right text. Pasting creates N issues. | Used |
| 47 | **Pull to refresh** | — | — | **Not used.** Nothing remote to refresh. A fake refresh control misleads under the HIG (D16). |
| 48 | **Split view controller columns** | — | — | **Not used** (D3) |

**Haptics map**

| Event | Feedback |
|---|---|
| Drag lift, drop, list reorder, full-swipe action, pop-up and segmented changes | System-provided |
| A card drag enters a different board column | `UISelectionFeedbackGenerator.selectionChanged()` |
| An issue becomes Done (any route) | `UINotificationFeedbackGenerator` `.success` |
| Colour or icon chosen in the Project Editor | `UISelectionFeedbackGenerator` |
| Everything else | None |

---

## 7. Component inventory

Exhaustive, for gap analysis. Screen codes: **PL** Projects List · **PE** Project Editor · **PH** Project Home · **RC** Recent · **ST** Settings (+ People, Labels, Archived) · **BL** Backlog · **BD** Board · **ID** Issue Detail · **IE** Issue Editor · **LP** Labels Picker · **PT** Pages Tree · **PG** Page (reader and editor) · **MP** Move Page · **SR** Search · **SB** iPad sidebar · **ALL** app-wide.

### 7.1 App, scenes and state

| Class / feature | Used in | Configuration |
|---|---|---|
| `UIApplicationDelegate.buildMenu(with:)` / `UIMenuBuilder` | ALL | Inserts File, View, Go and Issue menus and Settings…, and adds Delete and Edit… to Edit. Feeds the iPad ⌘ HUD. |
| `UICommand` / `UIKeyCommand` | ALL, PT, editors | `discoverabilityTitle` set. Validated in `validate(_:)` and `canPerformAction(_:withSender:)`. `UIKeyCommand.inputEscape` for Esc. `wantsPriorityOverSystemBehavior = true` for → / ← in PT. |
| `UIWindowScene` / `UISceneDelegate` | ALL | `stateRestorationActivity(for:)`, restores in `scene(_:willConnectTo:options:)`. `windowScene.title` mirrors the top screen. |
| Multiple scenes | ALL (iPad) | `UIApplicationSupportsMultipleScenes = YES`. `UIApplication.activateSceneSession(for:)` with a `UISceneSessionActivationRequest` carrying `NSUserActivity` "projects.open-item". |
| `NSUserActivity` | ALL | Types `projects.scene-state` and `projects.open-item`. `userInfo` per §3.5. |
| `UserDefaults` | ALL | Sidebar visibility, filters, expansion state, recent searches, last board column. |
| `Codable` + `FileManager` atomic write | ALL | `store.json` in Application Support, written with a 0.5 s debounce and on background. |
| `UndoManager` (responder chain) | ALL | `levelsOfUndo = 50`, `setActionName`, shake to undo, three-finger gestures. |
| `registerForTraitChanges(_:handler:)` | BD, PG, ID, IE, tiles | Re-layout or re-render on horizontal size class, content size category and user interface style. |

### 7.2 Containers and presentation

| Class / feature | Used in | Configuration |
|---|---|---|
| `UITabBarController` | root | `mode = .tabSidebar`, `tabs` API, `customizationIdentifier = "projects.tabs"`, `selectedTab`, `setTabBarHidden(_:animated:)` (BL edit mode, compact) |
| `UITab` | Recent, Settings, each project | Stable `identifier`, `title`, `image`, `subtitle` (project key), `badgeValue` (overdue count), `preferredPlacement` `.default` (Recent), `.optional` (projects), `.sidebarOnly` (Settings) |
| `UITabGroup` | Projects | `managingNavigationController`, `allowsReordering = true`, `sidebarActions = [New Project]`, children rebuilt from the store with stable IDs, group root VC = PL |
| `UISearchTab` | Search | `preferredPlacement = .pinned` |
| `UITabBarController.Sidebar` + its delegate | SB | `isHidden` persisted per scene. The item-update hook tints project symbols. The context-menu hook gives Edit, Archive, Open in New Window. Footer content configuration "On This Device". |
| `UINavigationController` | each tab, each sheet | `navigationBar.prefersLargeTitles = true` in tabs, `false` in sheets. Toolbar shown only in BL edit mode. `interactivePopGestureRecognizer` disabled in PG edit mode. |
| Child view controller containment | PG | Swaps reader and editor with a cross-dissolve |
| `UISheetPresentationController` | IE, PE, ST (compact), LP, MP, Pages Tree (compact) | `detents` `[.large()]` or `[.medium(), .large()]`, `prefersGrabberVisible`, `prefersScrollingExpandsWhenScrolledToEdge` |
| `modalPresentationStyle` | IE, PE, MP, ST | `.pageSheet` (compact), `.formSheet` (iPad) |
| `UIPopoverPresentationController` | LP, Pages Tree, share sheets, action sheets | `sourceItem` (bar buttons) or `sourceView` (cells). `adaptiveSheetPresentationController.detents = [.medium(), .large()]`. |
| `UIAdaptivePresentationControllerDelegate` | IE, PE | `presentationControllerDidAttemptToDismiss(_:)` → discard action sheet |
| `isModalInPresentation` | IE, PE, PG draft | `true` while dirty |
| `UIAlertController` | ST, PT (New Page), People, Labels, IE / PG (discard), ID (delete), Archived | `.alert` with one text field and `preferredAction`. `.actionSheet` anchored as a popover on iPad. |
| `UIActivityViewController` | Issue Share, Page Share, Export Data | Plain text, or file URLs for `.md` and `.json` |

### 7.3 Bars and menus

| Class / feature | Used in | Configuration |
|---|---|---|
| `UINavigationItem` | all screens | `title`. `largeTitleDisplayMode` `.always` (PL), `.automatic` (PH, BL, PT, RC, SR, ST), `.never` (BD, ID, PG). `hidesBackButton` (BL edit, PG edit). `prompt` (MP). `titleView` (BD compact segmented control). |
| `UINavigationItem.style = .editor`, `centerItemGroups`, `leadingItemGroups` | PG (iPad) | Pages Tree button in the leading group. Undo and Redo in the centre in edit mode. |
| `UINavigationItem.titleMenuProvider` + `renameDelegate` | PG | Suggested Rename, Move and Export, plus Find in Page. Inline rename with validation. |
| `UINavigationItem.searchController` | SR, LP | `hidesSearchBarWhenScrolling = false`. `preferredSearchBarPlacement = .stacked` (SR). |
| `UIBarButtonItem` system items | PL, PT (`.add`), ID (`.edit`), editors (`.cancel`, `.done`-styled Add / Done) | — |
| `UIBarButtonItem` image + `menu` | PL, PH, ID, PG (`ellipsis.circle`), PH (`plus`), BL and BD (filter) | Tap shows the menu (`showsMenuAsPrimaryAction` semantics) |
| `UIBarButtonItem(primaryAction:menu:)` | BL `plus` | Tap = quick add. Long-press = menu. |
| `editButtonItem` | PT, PG | Toggles `setEditing(_:animated:)`. Title changes Edit ⇄ Done. |
| Title-only bar items | BL (Select, Select All), PG edit (Cancel) | — |
| `UIBarButtonItem.flexibleSpace()` | BL toolbar, formatting bar | — |
| `UIBarButtonItemGroup` | PG centre items, `inputAssistantItem` groups | — |
| `UIToolbar` (navigation toolbar) | BL edit mode | Move ▸ · Priority ▸ · Assignee ▸ · Delete, with flexible spaces. The status reads "3 Selected". |
| `UIToolbar` as `inputAccessoryView` | IE, PG (iPhone) | The formatting bar (§4.11) |
| `UITextInputAssistantItem` | IE, PG (iPad) | Formatting items in the leading and trailing groups |
| `UIMenu` / `UIAction` | ALL | `.displayInline`, `.singleSelection`. `UIMenuElement.Attributes` `.destructive`, `.disabled`, `.keepsMenuPresented` (BL/BD Type filter). `state = .on` for current values. |
| `UIDeferredMenuElement.uncached` | Assignee menus | Always reflects the current People list |
| `UIContextMenuConfiguration` | PL, PH, RC, BL, BD, PT, SR, SB, text links | `previewProvider` (issue and page previews), `actionProvider`. Multi-item via `contextMenuConfigurationForItemsAt:point:`. Commit via `willPerformPreviewActionForMenuWith:animator:`. |
| `UISegmentedControl` | IE (Type, Status), BD compact title | `UIAction`-based segments. Replaced by `.popUpMenu` rows at accessibility sizes (IE). |

### 7.4 Collection views and cells

| Class / feature | Used in | Configuration |
|---|---|---|
| `UICollectionView` | every list, BD outer and columns, PE grids | `allowsFocus = true`, `selectionFollowsFocus = false`, `remembersLastFocusedIndexPath`, `allowsMultipleSelectionDuringEditing` (BL), `dragInteractionEnabled = true` (BL, BD, PT, PL), `keyboardDismissMode = .interactive` (BL, IE), `selfSizingInvalidation = .enabledIncludingConstraints` (ID, IE), `scrollsToTop` (BD centred column only) |
| `UICollectionViewCompositionalLayout(sectionProvider:)` | all | Mixed list and grid sections (PE). The custom board layout (BD). |
| `UICollectionLayoutListConfiguration` | lists | `.insetGrouped` (PL, PE, PH, RC, ST, ID, IE, LP, PT, MP), `.plain` (BL, SR). `headerMode = .supplementary`, `footerMode = .supplementary`, `showsSeparators`, `leadingSwipeActionsConfigurationProvider`, `trailingSwipeActionsConfigurationProvider` |
| `NSCollectionLayoutSection` | all | `contentInsetsReference = .readableContent` (inset-grouped screens). `orthogonalScrollingBehavior` `.groupPagingCentered` / `.continuous` / `.none` (BD). `visibleItemsInvalidationHandler` (BD segmented sync). `interGroupSpacing`. |
| `NSCollectionLayoutItem` / `Group` / `Size` | BD, PE | `.fractionalWidth`, `.fractionalHeight(1)`, `.absolute`, `.estimated(96)` |
| `NSCollectionLayoutDecorationItem.background` | PE grids | Grouped-style rounded background |
| `UICollectionViewDiffableDataSource` + `NSDiffableDataSourceSnapshot` | all | ID-keyed, `reconfigureItems`. `reorderingHandlers` (PL, BL, PT). |
| `NSDiffableDataSourceSectionSnapshot` | PT, MP | Hierarchical `append(_:to:)`, `expand` / `collapse`, `sectionSnapshotHandlers` (persist expansion) |
| `UICollectionView.CellRegistration` / `SupplementaryRegistration` | all | — |
| `UICollectionViewListCell` | lists | Accessories, `indentationLevel` (clamped at 6, PT) |
| `UICollectionViewCell` + custom `UIContentConfiguration` / `UIContentView` | BD cards, BD columns, PE swatches and icons | Built from `UILabel`, `UIImageView` and `UIStackView` only |
| `UIListContentConfiguration` | lists | `.cell()`, `.subtitleCell()`, `.valueCell()`, `.groupedHeader()` / `.header()`, `.groupedFooter()` / `.footer()`, `imageProperties.tintColor`, `preferredSymbolConfiguration`, `textProperties` overrides (ID title `.title2`) |
| `UIListContentView` (standalone) | PH summary cell | Sits above a `UIProgressView` |
| `UIBackgroundConfiguration` | BD cards, PE preview | List-cell style with `cornerRadius = 10`. `.clear()` for the preview. |
| `UICellAccessory` | lists | `.disclosureIndicator(displayed:)`, `.outlineDisclosure(options: .init(style: .cell))`, `.reorder(displayed: .whenEditing)`, `.delete(displayed: .whenEditing)`, `.multiselect(displayed: .whenEditing)`, `.checkmark()`, `.label(text:)`, `.detail()` (BL quick add), `.popUpMenu(_:)` (ID, IE), `.customView` (priority, avatar, date picker, buttons, switch) |
| `UISwipeActionsConfiguration` / `UIContextualAction` | PL, PH, RC, BL, SR, PT, People, Labels, Archived | `performsFirstActionWithFullSwipe`, `image`, `backgroundColor`, `.destructive` style |
| `UICollectionViewDragDelegate` | BL, BD, PT | `itemsForBeginning`, `itemsForAddingTo`, `dragPreviewParametersForItemAt` (rounded `visiblePath`) |
| `UICollectionViewDropDelegate` | BL, BD, PT | `dropSessionDidUpdate` → `UICollectionViewDropProposal` `.move` / `.copy` / `.forbidden` with `.insertAtDestinationIndexPath` / `.insertIntoDestinationIndexPath`. `performDrop` with `coordinator.drop(_:toItemAt:)`. |
| `UIDragItem` / `NSItemProvider` / `UIDragSession.localContext` | BL, BD, PT | Plain-text representations. `localObject` = ID. |
| Spring loading (`UISpringLoadedInteraction`) | PT | Expands a collapsed parent after a 1 s hover |
| Multiple-selection interaction | BL | `collectionView(_:shouldBeginMultipleSelectionInteractionAt:)` → `true`. The began callback enters editing. |
| `collectionView(_:performPrimaryActionForItemAt:)` | all lists, BD | Tap and keyboard activation without persistent selection |

### 7.5 Controls, text and system services

| Class / feature | Used in | Configuration |
|---|---|---|
| `UIContentUnavailableConfiguration` | PL, RC, BL, BD, PT, PG, SR, People, Labels, Archived, LP | `.empty()` with image, text, secondary text and `button` (`.filled()`). `.search()` (SR). Set through `contentUnavailableConfiguration` and `updateContentUnavailableConfiguration(using:)`. |
| `UIContentUnavailableView` | BD empty column | The column's `backgroundView` |
| `UISearchController` / `UISearchBar` | SR, LP | `scopeButtonTitles`, `scopeBarActivation = .onSearchActivation`, `obscuresBackgroundDuringPresentation = false`, `searchResultsUpdater`, `searchSuggestions` (`UISearchSuggestionItem`) |
| `UISearchTextField.tokens` / `UISearchToken` | SR | Project and status tokens with icons and `representedObject` |
| `UITextView` (TextKit 2) | ID (read), IE, PG | `isEditable`, `isSelectable`, `isScrollEnabled = false` in cells, `isFindInteractionEnabled`, `textView(_:primaryActionFor:defaultAction:)`, `textView(_:menuConfigurationFor:defaultMenu:)`, `textView(_:editMenuForTextIn:suggestedActions:)`, `inputAccessoryView`, `inputAssistantItem`, `keyboardDismissMode` |
| `UIFindInteraction` | PG | Find (⌘F), Find Next and Previous (⌘G, ⇧⌘G), Replace (⌥⌘F) |
| `UITextField` | PE, IE, BL quick add, alerts | Placeholder, autocapitalization (`.words` / `.allCharacters` / `.sentences`), `returnKeyType`, `clearButtonMode = .whileEditing` |
| `UIKeyboardLayoutGuide` | BL, IE, PG editor | Bottom constraints follow the keyboard |
| `NSAttributedString` / `NSParagraphStyle` / `NSTextAttachment` | markdown renderer | Heading styles, hanging indents, SF Symbol attachments with accessibility labels, `.link`, `.backgroundColor` for code, `.accessibilityTextHeadingLevel` |
| `UIFont.preferredFont(forTextStyle:)`, `UIFontMetrics`, `monospacedSystemFont`, monospaced digits | ALL | Every label sets `adjustsFontForContentSizeCategory = true` |
| `UIImage(systemName:)` + `UIImage.SymbolConfiguration` | ALL | `textStyle`-scaled symbols, hierarchical rendering for status symbols |
| `UIGraphicsImageRenderer` | tiles, avatars | Cached per trait collection |
| `UIDatePicker` | ID (`.compact`, `.date`), IE (`.inline`, `.date`) | — |
| `UISwitch` | IE (Due Date) | Inserts or removes the inline picker row |
| `UIButton` + `UIButton.Configuration` | BD column add (`.plain`), ID Add Date and remove date (`.plain`), empty-state buttons (`.filled`) | `isPointerInteractionEnabled = true` |
| `UIProgressView` | PH | `progressTintColor` = project colour |
| `UIStackView`, `UILabel`, `UIImageView` | BD cards and headers, PE preview, PH summary | — |
| `UIPasteboard.general` | Copy Issue ID, Copy Link | `string` |
| `UIApplication.open(_:)` | external links (default text-view action) | — |
| `UIFeedbackGenerator` | BD, PE, Done transitions | `UISelectionFeedbackGenerator`, `UINotificationFeedbackGenerator` |
| `UIPointerInteraction` / `UIPointerStyle` | BD cards | `.lift` effect |
| Focus system (`UIFocusSystem`, `focusGroupIdentifier`, `UIFocusHaloEffect`) | ALL, BD | One focus group per board column. Halo with corner radius 10 on cards. |
| Accessibility API | ALL | `accessibilityLabel` / `Value` / `Traits` (`.header`, `.selected`, `.notEnabled`), `UIAccessibilityCustomAction`, `accessibilityContainerType = .semanticGroup`, `UIAccessibility.post(notification: .announcement, …)`, `accessibilityDragSourceDescriptors` / `accessibilityDropPointDescriptors` (`UIAccessibilityLocationDescriptor`), `showsLargeContentViewer` |
| `RelativeDateTimeFormatter`, `Date.FormatStyle` | ALL | "2 hours ago", "Thu", "12 Dec" |
| Semantic and system colours | ALL | `systemBackground`, `systemGroupedBackground`, `secondarySystemGroupedBackground`, `tertiarySystemFill`, `label` / `secondaryLabel` / `tertiaryLabel`, the 12 palette colours (§8.5) |

### 7.6 Deliberately not used (record them as "not needed", not as gaps)

`UISplitViewController` (D3) · `UIRefreshControl` (D16) · `UITableView` (collection-view lists throughout) · `UIPageViewController` and `UIPageControl` (the board pages with an orthogonal section) · `UICalendarView` (the inline `UIDatePicker` is enough) · `UIColorWell` and `UIColorPickerViewController` (system palette only) · `UIStepper`, `UISlider`, `UIActivityIndicatorView` (nothing to step, scrub or wait for) · `UIDocumentPickerViewController` and `UIDocumentBrowserViewController` (export goes through the share sheet) · `SFSafariViewController` (links open in Safari) · `UIScene` drop-to-open (only the menu creates windows).

---

## 8. Copy and iconography

### 8.1 Terminology

| Use | Meaning | Don't use |
|---|---|---|
| **Project** | A container for issues and pages | Space, workspace, board (as a container) |
| **Key** | The 2–5 character project prefix (`MOB`) | Code, prefix |
| **Issue** | Any tracked item | Ticket, task (Task is a *type*), card (in copy) |
| **Issue ID** | `MOB-4` (used in "Copy Issue ID") | Ticket number |
| **Task · Bug · Story** | Issue types | Epic, sub-task (deferred) |
| **To Do · In Progress · Done** | Statuses, always in this order | Open, closed, resolved, doing |
| **None · Low · Medium · High** | Priorities | Lowest, highest, critical, P1 |
| **Assignee · Unassigned** | Who an issue is for | Owner, user |
| **People · Person** | The local list of names | Users, members, team |
| **Label** (shown as `#name`) | A tag | Tag, component |
| **Due Date** | — | Deadline |
| **Board · Column** | The kanban view and its status lanes | Swimlane, kanban (in copy) |
| **Backlog** | Ranked list of open issues | Queue, sprint |
| **Page · Child Page · Top Level** | Wiki documents | Doc, article, subpage |
| **Archive · Unarchive** | Hide a project reversibly | Close, deactivate |
| **On This Device** | Where data lives | Cloud, sync, account |

**Style:** title case for navigation titles, buttons, menu items and section headers ("New Issue", "Move to Top", "Due Soon"). Sentence case for footers, empty-state secondary text and alert messages. Use "…" (U+2026) on any command that asks for more input ("Edit Project…", "Move…", "Share…"). Use curly quotes and apostrophes. Address the user as "you" only in explanations, never in buttons.

### 8.2 Labels for buttons, menus and accessibility

| Context | Visible label | Accessibility label if icon-only |
|---|---|---|
| Add project / issue / page | — (`plus`) | "New Project" / "New Issue" / "New Page" |
| More menu | — (`ellipsis.circle`) | "More" |
| Filter menu | — (`line.3.horizontal.decrease.circle`) | "Filter", value "On" or "Off" |
| Board column add | — (`plus`) | "Add Issue to In Progress" |
| Pages Tree popover (iPad) | — (`list.bullet.indent`) | "Pages" |
| Remove due date | — (`xmark.circle.fill`) | "Remove Due Date" |
| Formatting bar | — | "Heading", "Bold", "Italic", "Code", "Bulleted List", "Numbered List", "Checklist", "Link", "Insert Issue Link", "Hide Keyboard" |
| Editors | Cancel · Add · Done | — |
| Destructive | Delete Issue · Delete Page · Delete 3 Pages · Erase · Discard Changes | — |
| Non-destructive escape | Keep Editing · Cancel | — |
| Swipe actions | Start · Done · Reopen · Delete · Top · Archive · Edit · Remove · Unarchive · New Child | (same) |
| VoiceOver announcements | "MOB-4 moved to In Progress, position 1 of 3" · "MOB-10 created" · "Issue deleted. Shake or press Command-Z to undo." | — |

### 8.3 SF Symbols by concept

| Concept | Symbol | Concept | Symbol |
|---|---|---|---|
| Projects tab / group | `square.stack.3d.up` | Recent tab | `clock` |
| Search tab | `magnifyingglass` (system) | Settings | `gearshape` |
| Board | `rectangle.split.3x1` | Backlog | `list.number` |
| Pages (destination) | `doc.on.doc` | Page | `doc.text` |
| New page / child page | `doc.badge.plus` | Pages Tree button | `list.bullet.indent` |
| Task | `checkmark.square.fill` | Bug | `ladybug.fill` |
| Story | `bookmark.fill` | Quick-add placeholder | `checkmark.square` |
| To Do | `circle` | In Progress | `circle.lefthalf.filled` |
| Done | `checkmark.circle.fill` | Priority None (Detail row only) | `minus` |
| Priority Low | `exclamationmark` | Priority Medium | `exclamationmark.2` |
| Priority High | `exclamationmark.3` | Assignee (unassigned) | `person.crop.circle` |
| People | `person.2` | Labels | `tag` |
| Due date | `calendar` | Overdue | `calendar.badge.exclamationmark` |
| Add | `plus` | Add (inline create) | `plus.circle.fill` |
| More | `ellipsis.circle` | Filter (off / on) | `line.3.horizontal.decrease.circle` / `.fill` |
| Edit | `pencil` | Delete | `trash` |
| Archive | `archivebox` | Unarchive | `tray.and.arrow.up` |
| Move page | `folder` | Move up / down | `arrow.up` / `arrow.down` |
| Move to top / bottom | `arrow.up.to.line` / `arrow.down.to.line` | Open | `arrow.right.circle` |
| Start (swipe) | `play.fill` | Done (swipe) | `checkmark` |
| Reopen | `arrow.uturn.backward` | Remove from Recent | `xmark` |
| Clear recents | `xmark.circle` | Copy ID | `doc.on.doc` |
| Copy link / Link | `link` | Share / Export | `square.and.arrow.up` |
| Open in New Window | `macwindow.badge.plus` | Find in Page | `text.magnifyingglass` |
| Restore sample data | `arrow.counterclockwise` | On This Device | `iphone` / `ipad` |
| Heading | `textformat.size` | Bold / Italic | `bold` / `italic` |
| Code | `chevron.left.forwardslash.chevron.right` | Bulleted / numbered list | `list.bullet` / `list.number` |
| Checklist | `checklist` | Insert issue link | `number` |
| Hide keyboard | `keyboard.chevron.compact.down` | Undo / Redo (iPad centre) | `arrow.uturn.backward` / `arrow.uturn.forward` |
| Checklist item (reader) | `square` / `checkmark.square.fill` | Empty backlog | `checkmark.circle` |

### 8.4 Project icon set (24, shown in the Project Editor grid in this order)

`iphone` · `ipad` · `laptopcomputer` · `globe` · `server.rack` · `cpu` · `hammer` · `wrench.and.screwdriver` · `paintbrush` · `pencil.and.ruler` · `house` · `building.2` · `cart` · `briefcase` · `chart.bar` · `megaphone` · `book` · `graduationcap` · `leaf` · `airplane` · `camera` · `music.note` · `gamecontroller` · `heart`

### 8.5 Colour palette

**Project colours (12, Project Editor order):** `systemRed` · `systemOrange` · `systemYellow` · `systemGreen` · `systemMint` · `systemTeal` · `systemCyan` · `systemBlue` · `systemIndigo` · `systemPurple` · `systemPink` · `systemBrown`. Tiles always carry a white glyph, following Reminders and Settings. The tile is decorative: the project name sits next to it, so contrast on yellow and mint is acceptable.

| Meaning | Colour | Always paired with |
|---|---|---|
| Task / Bug / Story | `systemBlue` / `systemRed` / `systemGreen` | Distinct symbol shape + VoiceOver type name |
| To Do / In Progress / Done | `secondaryLabel` / `systemBlue` / `systemGreen` | Symbol + status text |
| Priority Low / Medium / High | `systemGray` / `systemOrange` / `systemRed` | One, two or three marks + VoiceOver "High priority" |
| Overdue / due today or tomorrow | `systemRed` / `systemOrange` | Badge symbol + date text |
| Swipe: Start, Unarchive, New Child | `systemBlue` | Icon + title |
| Swipe: Done | `systemGreen` | |
| Swipe: Delete | `systemRed` (`.destructive`) | |
| Swipe: Top | `systemIndigo` | |
| Swipe: Archive | `systemPurple` | |
| Swipe: Edit, Reopen, Remove | `systemGray` | |
| App tint | `systemBlue` | — |

---

## 9. Seed data

Loaded on first launch, and again from Settings › Restore Sample Data, which adds the projects without touching other data. Dates are **offsets from the moment of seeding**: `-3d` means three days earlier, `+13d` means 13 days later (date only), `-2h` means two hours earlier. Ranks and sort indexes are given explicitly. IDs are generated at seed time and the YAML refers to items by key or title. Wireframes in §5 show this data as seen on Sunday 29 Nov 2026.

```yaml
people:
  - { name: Ana Silva }      # AS
  - { name: Ben Okafor }     # BO
  - { name: Chloe Martin }   # CM
  - { name: Dev Patel }      # DP

labels: [accessibility, bathroom, budget, content, design, docs, ipad, kitchen, onboarding, performance, seo]

projects:
  - name: Mobile App
    key: MOB
    symbol: iphone
    color: blue
    summary: Native iOS app for the Trailhead hiking guide.
    sortIndex: 1024
    createdAt: -30d
  - name: Website Relaunch
    key: WEB
    symbol: globe
    color: green
    summary: New marketing site and docs for the Trailhead launch.
    sortIndex: 2048
    createdAt: -26d
  - name: Home Renovation
    key: HOME
    symbol: house
    color: orange
    summary: Kitchen and bathroom refresh, spring 2027.
    sortIndex: 3072
    createdAt: -20d
```

**Issues (18: 9 To Do, 4 In Progress, 5 Done).** `nextIssueNumber` after seeding: MOB 10, WEB 6, HOME 5.

| Key | Type | Title | Status | Priority | Assignee | Labels | Due | Rank | Created | Updated | Completed | Viewed |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| MOB-1 | story | Trail list loads from bundled dataset | done | medium | Ana Silva | performance | — | 256 | -28d | -20d | -20d | — |
| MOB-2 | task | Set up app icon and launch screen | done | low | Chloe Martin | design | — | 512 | -27d | -15d | -15d | — |
| MOB-3 | bug | Map pins disappear after rotating iPad | done | high | Ben Okafor | ipad | — | 768 | -14d | -6d | -6d | — |
| MOB-4 | story | Offline map downloads for saved trails | inProgress | high | Ana Silva | performance | +13d | 1024 | -12d | -2h | — | -30m |
| MOB-5 | bug | VoiceOver reads distance as “km” instead of “kilometres” | inProgress | medium | Dev Patel | accessibility | +4d | 2048 | -6d | -1d | — | -3h |
| MOB-6 | story | Onboarding: ask for location only when the map opens | todo | medium | — | onboarding | — | 3072 | -9d | -9d | — | — |
| MOB-7 | task | Support Dynamic Type in trail detail header | todo | medium | Dev Patel | accessibility | — | 4096 | -8d | -8d | — | — |
| MOB-8 | bug | Elevation chart clips at largest text size | todo | low | — | accessibility, ipad | — | 5120 | -5d | -5d | — | — |
| MOB-9 | task | Add keyboard shortcuts for map zoom on iPad | todo | low | Ben Okafor | ipad | — | 6144 | -3d | -3d | — | — |
| WEB-1 | task | Choose static site generator | done | medium | Ben Okafor | — | — | 256 | -25d | -18d | -18d | — |
| WEB-2 | story | Landing page hero and download button | inProgress | high | Chloe Martin | design, content | +9d | 1024 | -10d | -5h | — | -2d |
| WEB-3 | task | Write privacy policy page | todo | high | Ana Silva | content | +16d | 2048 | -7d | -7d | — | — |
| WEB-4 | bug | Docs search returns stale results | todo | medium | Ben Okafor | docs | — | 3072 | -4d | -4d | — | — |
| WEB-5 | task | Add Open Graph images for social sharing | todo | low | — | seo | — | 4096 | -2d | -2d | — | — |
| HOME-1 | task | Get three quotes for kitchen cabinets | done | medium | Chloe Martin | kitchen, budget | — | 256 | -18d | -4d | -4d | — |
| HOME-2 | task | Order bathroom tiles | inProgress | high | — | bathroom, budget | +3d | 1024 | -11d | -1d | — | — |
| HOME-3 | bug | Fix leaking kitchen tap | todo | high | — | kitchen | **-2d (overdue)** | 2048 | -6d | -6d | — | — |
| HOME-4 | task | Pick paint colours for the hallway | todo | low | — | — | — | 3072 | -1d | -1d | — | — |

**Issue descriptions** (every other issue starts with an empty description):

```yaml
MOB-4: |
  Let hikers save a trail's map tiles to use with no signal.

  ## Acceptance criteria
  - Download from trail detail; show progress and allow cancel
  - Saved trails work in Airplane Mode
  - Storage is listed in Settings › Downloads

  Blocked by MOB-3 until pin rendering is stable. Design notes are on the Offline Maps page.
MOB-5: |
  VoiceOver says "12 km" as "twelve k m". Use `MeasurementFormatter` with `.long` unit style
  for the accessibility label only; keep the short form on screen.
MOB-8: |
  At AX5 the y-axis labels overflow the chart frame. The chart still clips offline when
  tiles are cached, so it isn't a network race.

  - [ ] Reproduce on iPhone SE
  - [ ] Try `UIFontMetrics` scaling with a max size
WEB-2: |
  Hero image, one-line pitch and an **App Store** button. Keep the page under 200 KB.
  See the Content Style Guide page for tone.
HOME-3: |
  Drips about once a second. Washer or cartridge? Ask the plumber when they come for HOME-2.
```

**Pages (12).** Listed as a tree. `sort` is the sibling `sortIndex`.

```yaml
Mobile App:
  - title: Product Brief
    sort: 1024
    updated: -12d
    body: |
      Trailhead helps hikers find, follow and save trails.

      ## Goals
      - Fast trail search with no account
      - Clear elevation and distance at a glance
      - Works in the backcountry
    children:
      - title: Personas
        sort: 1024
        updated: -12d
        body: |
          ## Weekend Walker
          Plans on Friday night, wants an easy 5 km loop.

          ## Peak Bagger
          Cares about elevation gain and summit times.
      - title: Release Plan
        sort: 2048
        updated: -5d
        viewed: -1d
        body: |
          ## 1.0 (December)
          - Trail list, detail and map
          - Accessibility pass (MOB-5, MOB-7)

          ## 1.1 (February)
          We ship offline maps in 1.1 once MOB-4 lands.
  - title: Architecture
    sort: 2048
    updated: -9d
    body: |
      UIKit app, no third-party UI libraries. Data is bundled JSON plus a tile cache.
    children:
      - title: Data Model
        sort: 1024
        updated: -9d
        body: |
          ## Entities
          - **Trail**: id, name, distance, elevation gain, polyline
          - **Waypoint**: trail id, name, coordinate

          Distances are stored in metres; format with `MeasurementFormatter`.
      - title: Offline Maps
        sort: 2048
        updated: -2d
        viewed: -1h
        body: |
          ## Goal
          Hikers can open a saved trail's map with no signal, so they can keep
          navigating when coverage drops.

          ## Approach
          - Download tiles per trail from the bundled style; MOB-4 tracks the work.
          - Cap storage at 500 MB; oldest trails are evicted first.

          ### Open questions
          - [ ] Pre-fetch neighbouring trails?
          - [x] Use a background URLSession

          > Keep the download UI out of onboarding.
  - title: Meeting Notes
    sort: 3072
    updated: -5d
    body: |
      Weekly notes, newest first.
    children:
      - title: Weekly Sync
        sort: 1024
        updated: -5d
        body: |
          **Attendees:** Ana, Ben, Chloe, Dev

          - MOB-3 fixed; verify on iPad mini
          - Dev to pair on MOB-5 with the accessibility checklist
          - Next: start MOB-6 after the 1.0 build
Website Relaunch:
  - title: Site Map
    sort: 1024
    updated: -8d
    body: |
      - Home
      - Features
      - Docs
        - Getting Started
        - FAQ
      - Privacy (WEB-3)
  - title: Content Style Guide
    sort: 2048
    updated: -6d
    body: |
      ## Voice
      Friendly, plain, outdoorsy. Short sentences.

      ## Words
      - Say **trail**, not *route*
      - Say **save**, not *bookmark*
Home Renovation:
  - title: Budget
    sort: 1024
    updated: -4d
    viewed: -4d
    body: |
      ## Kitchen
      - Cabinets: three quotes received (HOME-1)
      - Worktop: pending

      ## Bathroom
      - Tiles: ordering this week (HOME-2)
  - title: Contractors
    sort: 2048
    updated: -10d
    body: |
      - **Plumber:** booked for the tap and the bathroom
      - **Electrician:** quote requested
```

**Resulting first-launch state (used by the wireframes):**
- Projects list counts: MOB 6 open, WEB 4, HOME 3.
- Sidebar badge: Home Renovation shows 1 (HOME-3 overdue).
- Project Home (MOB): "3 of 9 done · 1 due soon".
- Recent: Today has MOB-4, Offline Maps and MOB-5. Yesterday has Release Plan. Previous 7 Days has WEB-2 and Budget.

---

## 10. Build order and milestones

Same order on both platforms, so the two implementations can be compared milestone by milestone. Day estimates are for one developer per platform. Items marked **(cut line)** are the first to drop if time runs short. They are listed so a gap is recorded as "deferred", not "unsupported".

| # | Milestone | Scope | Done when | Est. |
|---|---|---|---|---|
| M0 | **Store and seed** | Models (§2), JSON store with atomic writes, change notifications, rank arithmetic and rebalance, undoable command API, seed loader, markdown renderer with unit tests on the §4.14.4 table | Seed loads. Commands round-trip through undo. Renderer tests pass. | 0.5 d |
| M1 | **Shell and navigation** | `UITabBarController` with tabs, group, search tab and sidebar-only Settings. Projects List, Project Home, Recent, Settings (People, Labels, Archived). Project Editor sheet. Large titles. Empty states. | Every §3 path navigates. Sidebar ⇄ floating bar ⇄ compact keeps the stack (§3.4). | 1 d |
| M2 | **Issues** | IssueRow, Backlog (reorder, quick add, swipes, context menus with previews, filter, edit mode with toolbar and tab-bar hiding), Issue Detail (pop-ups, compact date picker, description render), Issue Editor (segmented controls, inline date, formatting bar, dirty protection), Labels Picker (popover ⇄ sheet) | Create, edit, rank, change status and delete all work, with undo, on iPhone and iPad | 1.5 d |
| M3 | **Board** | Compositional board layout (paging ⇄ side by side), column cells with inner collection views, custom card configuration, cross-column drag and drop, context-menu and VoiceOver alternatives, segmented title on compact, edge auto-paging **(cut line)** | Every move route from §4.9 gives the same data result, and the backlog order reflects board drops | 1 d |
| M4 | **Pages** | Pages Tree (outline, recent, reorder and nest by drag, spring-load **(cut line)**), Page reader (links, child pages, find), edit mode (in place, title menu and rename, formatting bar, iPad editor style with centre undo **(cut line)**), Move Page sheet, New Page alert | The tree can be reorganised by drag and by menu. Edits persist. Links navigate. | 1.5 d |
| M5 | **Search** | Scopes, ranking, snippets, recent searches, Go To, tokens and suggestions **(cut line)** | All §4.16 states reachable | 0.5 d |
| M6 | **Platform polish** | Main menu and HUD, key commands, focus groups, state restoration and drafts, haptics map, Dynamic Type audit (AX5), dark mode and Increase Contrast audit, VoiceOver audit (custom actions, announcements, headings), pointer effects, Export Data | The §6 checklist passes on iPhone SE, iPhone 16 Pro Max, iPad mini (portrait Split View ⅓) and iPad Pro 13" (Stage Manager) | 1 d |
| M7 | **Stretch** | Multiple windows and Open in New Window, VoiceOver drag and drop descriptors, drag-in from other apps, multi-item context menus **(all cut line)** | §6 rows 13, 17, 31 and 35 pass | 0.5 d |

**Total:** about 7 working days per platform for M0–M6, and 7.5 with M7. Comparing the two builds means walking through §6 and §7 row by row and recording each row as *matches*, *differs* (with notes) or *missing*.

### 10.1 Before you start: check these iOS 18 details against the SDK

The design leans on a few newer or easily misremembered APIs. If the SDK behaves differently from what this spec assumes, keep the *behaviour* described here, adjust the mechanism, and write the difference down. On the web side, each item is also a likely gap.

1. **Tab API:** `UITab`, `UITabGroup`, `UISearchTab`, `UITabBarController.mode = .tabSidebar`, the `tabs` property, `customizationIdentifier` and the `UITab.Placement` cases used (`.default`, `.optional`, `.pinned`, `.sidebarOnly`, `.fixed`).
2. **Managing navigation controller:** how `UITabGroup.managingNavigationController` builds the stack with the sidebar visible versus in tab-bar mode. If the system always keeps the group root, accept a "Projects" back button with the sidebar visible (minor deviation). Project tab view controllers must stay plain view controllers, because they get pushed in compact.
3. **Sidebar extras:** `UITabGroup.sidebarActions`, the sidebar delegate hooks for item customization and context menus, and the sidebar footer. Drop the footer if there's no slot for it.
4. **Tab bar hiding:** `UITabBarController.setTabBarHidden(_:animated:)` for Backlog edit mode.
5. **iOS 18 renames:** `UIBackgroundConfiguration.listCell()` and `UIListContentConfiguration.header()` / `.footer()` versus the older `listGroupedCell()`, `groupedHeader()` and `groupedFooter()`. Either is acceptable.
6. **Pop-up accessory:** `UICellAccessory.popUpMenu(_:)` behaviour with `.singleSelection` menus.
7. **Search suggestions:** `searchSuggestions` shows as a menu under the field on iPad and as a list on iPhone. Both are fine.
