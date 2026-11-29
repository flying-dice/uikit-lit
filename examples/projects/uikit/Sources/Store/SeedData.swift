import Foundation

/// The sample data from §9. Dates are offsets from the moment of seeding, so the sample
/// always looks current (D20). IDs are generated at seed time.
enum SeedData {
    /// A fresh document containing only the sample data.
    static func document(now: Date = AppClock.now, calendar: Calendar = .current) -> StoreDocument {
        var document = StoreDocument()
        add(to: &document, now: now, calendar: calendar)
        document.seededAt = now
        return document
    }

    /// Adds the sample projects to `document` without touching other data (Restore Sample Data).
    /// Existing people and labels with the same names are reused. A project key that is
    /// already taken gets a numeric suffix (MOB → MOB2).
    static func add(to document: inout StoreDocument, now: Date = AppClock.now, calendar: Calendar = .current) {
        let offsets = Offsets(now: now, calendar: calendar)

        var personIDs: [String: UUID] = [:]
        for name in people {
            if let existing = document.people.first(where: { $0.name == name }) {
                personIDs[name] = existing.id
            } else {
                let person = Person(id: UUID(), name: name, createdAt: offsets.days(-30))
                document.people.append(person)
                personIDs[name] = person.id
            }
        }

        var labelIDs: [String: UUID] = [:]
        for name in labels {
            if let existing = document.labels.first(where: { $0.name == name }) {
                labelIDs[name] = existing.id
            } else {
                let label = Label(id: UUID(), name: name, createdAt: offsets.days(-30))
                document.labels.append(label)
                labelIDs[name] = label.id
            }
        }

        let baseSortIndex = document.projects.map(\.sortIndex).max() ?? 0
        for seed in projects {
            let key = availableKey(seed.key, in: document)
            let projectIssues = issues.filter { $0.key.hasPrefix(seed.key + "-") }
            let project = Project(
                id: UUID(),
                name: seed.name,
                key: key,
                summary: seed.summary,
                symbolName: seed.symbol,
                color: seed.color,
                sortIndex: baseSortIndex + seed.sortIndex,
                nextIssueNumber: projectIssues.count + 1,
                isArchived: false,
                archivedAt: nil,
                createdAt: offsets.days(seed.createdDays),
                updatedAt: offsets.days(seed.createdDays)
            )
            document.projects.append(project)

            for issue in projectIssues {
                let number = Int(issue.key.split(separator: "-").last ?? "") ?? 0
                document.issues.append(Issue(
                    id: UUID(),
                    projectId: project.id,
                    number: number,
                    type: issue.type,
                    title: issue.title,
                    descriptionMarkdown: descriptions[issue.key] ?? "",
                    status: issue.status,
                    priority: issue.priority,
                    assigneeId: issue.assignee.flatMap { personIDs[$0] },
                    labelIds: issue.labels.compactMap { labelIDs[$0] },
                    dueDate: issue.dueDays.map { DateOnly.string(from: offsets.days($0), calendar: calendar) },
                    rank: issue.rank,
                    createdAt: offsets.date(issue.created),
                    updatedAt: offsets.date(issue.updated),
                    completedAt: issue.completed.map(offsets.date),
                    lastViewedAt: issue.viewed.map(offsets.date)
                ))
            }

            for page in pages[seed.name] ?? [] {
                append(page, parentId: nil, projectId: project.id, to: &document, offsets: offsets)
            }
        }
    }

    private static func append(_ seed: PageSeed, parentId: UUID?, projectId: UUID, to document: inout StoreDocument, offsets: Offsets) {
        let updated = offsets.days(seed.updatedDays)
        let page = Page(
            id: UUID(),
            projectId: projectId,
            parentId: parentId,
            title: seed.title,
            bodyMarkdown: seed.body,
            sortIndex: seed.sort,
            createdAt: updated,
            updatedAt: updated,
            lastViewedAt: seed.viewed.map(offsets.date)
        )
        document.pages.append(page)
        for child in seed.children {
            append(child, parentId: page.id, projectId: projectId, to: &document, offsets: offsets)
        }
    }

    private static func availableKey(_ key: String, in document: StoreDocument) -> String {
        let taken = Set(document.projects.map(\.key))
        guard taken.contains(key) else { return key }
        for suffix in 2...9 {
            let candidate = String(key.prefix(4)) + String(suffix)
            if !taken.contains(candidate) { return candidate }
        }
        return key
    }

    // MARK: - Offsets

    enum Offset {
        case days(Int)
        case hours(Int)
        case minutes(Int)
    }

    private struct Offsets {
        let now: Date
        let calendar: Calendar

        func days(_ value: Int) -> Date {
            calendar.date(byAdding: .day, value: value, to: now) ?? now
        }

        func date(_ offset: Offset) -> Date {
            switch offset {
            case .days(let value): return days(value)
            case .hours(let value): return now.addingTimeInterval(TimeInterval(value) * 3600)
            case .minutes(let value): return now.addingTimeInterval(TimeInterval(value) * 60)
            }
        }
    }

    // MARK: - Data (§9)

    private struct ProjectSeed {
        let name: String
        let key: String
        let symbol: String
        let color: ProjectColor
        let summary: String
        let sortIndex: Double
        let createdDays: Int
    }

    private struct IssueSeed {
        let key: String
        let type: IssueType
        let title: String
        let status: IssueStatus
        let priority: IssuePriority
        let assignee: String?
        let labels: [String]
        let dueDays: Int?
        let rank: Double
        let created: Offset
        let updated: Offset
        let completed: Offset?
        let viewed: Offset?
    }

    private struct PageSeed {
        let title: String
        let sort: Double
        let updatedDays: Int
        var viewed: Offset? = nil
        let body: String
        var children: [PageSeed] = []
    }

    private static let people = ["Ana Silva", "Ben Okafor", "Chloe Martin", "Dev Patel"]

    private static let labels = [
        "accessibility", "bathroom", "budget", "content", "design", "docs",
        "ipad", "kitchen", "onboarding", "performance", "seo",
    ]

    private static let projects: [ProjectSeed] = [
        ProjectSeed(name: "Mobile App", key: "MOB", symbol: "iphone", color: .blue,
                    summary: "Native iOS app for the Trailhead hiking guide.", sortIndex: 1024, createdDays: -30),
        ProjectSeed(name: "Website Relaunch", key: "WEB", symbol: "globe", color: .green,
                    summary: "New marketing site and docs for the Trailhead launch.", sortIndex: 2048, createdDays: -26),
        ProjectSeed(name: "Home Renovation", key: "HOME", symbol: "house", color: .orange,
                    summary: "Kitchen and bathroom refresh, spring 2027.", sortIndex: 3072, createdDays: -20),
    ]

    private static let issues: [IssueSeed] = [
        IssueSeed(key: "MOB-1", type: .story, title: "Trail list loads from bundled dataset", status: .done, priority: .medium,
                  assignee: "Ana Silva", labels: ["performance"], dueDays: nil, rank: 256,
                  created: .days(-28), updated: .days(-20), completed: .days(-20), viewed: nil),
        IssueSeed(key: "MOB-2", type: .task, title: "Set up app icon and launch screen", status: .done, priority: .low,
                  assignee: "Chloe Martin", labels: ["design"], dueDays: nil, rank: 512,
                  created: .days(-27), updated: .days(-15), completed: .days(-15), viewed: nil),
        IssueSeed(key: "MOB-3", type: .bug, title: "Map pins disappear after rotating iPad", status: .done, priority: .high,
                  assignee: "Ben Okafor", labels: ["ipad"], dueDays: nil, rank: 768,
                  created: .days(-14), updated: .days(-6), completed: .days(-6), viewed: nil),
        IssueSeed(key: "MOB-4", type: .story, title: "Offline map downloads for saved trails", status: .inProgress, priority: .high,
                  assignee: "Ana Silva", labels: ["performance"], dueDays: 13, rank: 1024,
                  created: .days(-12), updated: .hours(-2), completed: nil, viewed: .minutes(-30)),
        IssueSeed(key: "MOB-5", type: .bug, title: "VoiceOver reads distance as “km” instead of “kilometres”", status: .inProgress, priority: .medium,
                  assignee: "Dev Patel", labels: ["accessibility"], dueDays: 4, rank: 2048,
                  created: .days(-6), updated: .days(-1), completed: nil, viewed: .hours(-3)),
        IssueSeed(key: "MOB-6", type: .story, title: "Onboarding: ask for location only when the map opens", status: .todo, priority: .medium,
                  assignee: nil, labels: ["onboarding"], dueDays: nil, rank: 3072,
                  created: .days(-9), updated: .days(-9), completed: nil, viewed: nil),
        IssueSeed(key: "MOB-7", type: .task, title: "Support Dynamic Type in trail detail header", status: .todo, priority: .medium,
                  assignee: "Dev Patel", labels: ["accessibility"], dueDays: nil, rank: 4096,
                  created: .days(-8), updated: .days(-8), completed: nil, viewed: nil),
        IssueSeed(key: "MOB-8", type: .bug, title: "Elevation chart clips at largest text size", status: .todo, priority: .low,
                  assignee: nil, labels: ["accessibility", "ipad"], dueDays: nil, rank: 5120,
                  created: .days(-5), updated: .days(-5), completed: nil, viewed: nil),
        IssueSeed(key: "MOB-9", type: .task, title: "Add keyboard shortcuts for map zoom on iPad", status: .todo, priority: .low,
                  assignee: "Ben Okafor", labels: ["ipad"], dueDays: nil, rank: 6144,
                  created: .days(-3), updated: .days(-3), completed: nil, viewed: nil),
        IssueSeed(key: "WEB-1", type: .task, title: "Choose static site generator", status: .done, priority: .medium,
                  assignee: "Ben Okafor", labels: [], dueDays: nil, rank: 256,
                  created: .days(-25), updated: .days(-18), completed: .days(-18), viewed: nil),
        IssueSeed(key: "WEB-2", type: .story, title: "Landing page hero and download button", status: .inProgress, priority: .high,
                  assignee: "Chloe Martin", labels: ["design", "content"], dueDays: 9, rank: 1024,
                  created: .days(-10), updated: .hours(-5), completed: nil, viewed: .days(-2)),
        IssueSeed(key: "WEB-3", type: .task, title: "Write privacy policy page", status: .todo, priority: .high,
                  assignee: "Ana Silva", labels: ["content"], dueDays: 16, rank: 2048,
                  created: .days(-7), updated: .days(-7), completed: nil, viewed: nil),
        IssueSeed(key: "WEB-4", type: .bug, title: "Docs search returns stale results", status: .todo, priority: .medium,
                  assignee: "Ben Okafor", labels: ["docs"], dueDays: nil, rank: 3072,
                  created: .days(-4), updated: .days(-4), completed: nil, viewed: nil),
        IssueSeed(key: "WEB-5", type: .task, title: "Add Open Graph images for social sharing", status: .todo, priority: .low,
                  assignee: nil, labels: ["seo"], dueDays: nil, rank: 4096,
                  created: .days(-2), updated: .days(-2), completed: nil, viewed: nil),
        IssueSeed(key: "HOME-1", type: .task, title: "Get three quotes for kitchen cabinets", status: .done, priority: .medium,
                  assignee: "Chloe Martin", labels: ["kitchen", "budget"], dueDays: nil, rank: 256,
                  created: .days(-18), updated: .days(-4), completed: .days(-4), viewed: nil),
        IssueSeed(key: "HOME-2", type: .task, title: "Order bathroom tiles", status: .inProgress, priority: .high,
                  assignee: nil, labels: ["bathroom", "budget"], dueDays: 3, rank: 1024,
                  created: .days(-11), updated: .days(-1), completed: nil, viewed: nil),
        IssueSeed(key: "HOME-3", type: .bug, title: "Fix leaking kitchen tap", status: .todo, priority: .high,
                  assignee: nil, labels: ["kitchen"], dueDays: -2, rank: 2048,
                  created: .days(-6), updated: .days(-6), completed: nil, viewed: nil),
        IssueSeed(key: "HOME-4", type: .task, title: "Pick paint colours for the hallway", status: .todo, priority: .low,
                  assignee: nil, labels: [], dueDays: nil, rank: 3072,
                  created: .days(-1), updated: .days(-1), completed: nil, viewed: nil),
    ]

    private static let descriptions: [String: String] = [
        "MOB-4": """
        Let hikers save a trail's map tiles to use with no signal.

        ## Acceptance criteria
        - Download from trail detail; show progress and allow cancel
        - Saved trails work in Airplane Mode
        - Storage is listed in Settings › Downloads

        Blocked by MOB-3 until pin rendering is stable. Design notes are on the Offline Maps page.
        """,
        "MOB-5": """
        VoiceOver says "12 km" as "twelve k m". Use `MeasurementFormatter` with `.long` unit style
        for the accessibility label only; keep the short form on screen.
        """,
        "MOB-8": """
        At AX5 the y-axis labels overflow the chart frame. The chart still clips offline when
        tiles are cached, so it isn't a network race.

        - [ ] Reproduce on iPhone SE
        - [ ] Try `UIFontMetrics` scaling with a max size
        """,
        "WEB-2": """
        Hero image, one-line pitch and an **App Store** button. Keep the page under 200 KB.
        See the Content Style Guide page for tone.
        """,
        "HOME-3": """
        Drips about once a second. Washer or cartridge? Ask the plumber when they come for HOME-2.
        """,
    ]

    private static let pages: [String: [PageSeed]] = [
        "Mobile App": [
            PageSeed(title: "Product Brief", sort: 1024, updatedDays: -12, body: """
            Trailhead helps hikers find, follow and save trails.

            ## Goals
            - Fast trail search with no account
            - Clear elevation and distance at a glance
            - Works in the backcountry
            """, children: [
                PageSeed(title: "Personas", sort: 1024, updatedDays: -12, body: """
                ## Weekend Walker
                Plans on Friday night, wants an easy 5 km loop.

                ## Peak Bagger
                Cares about elevation gain and summit times.
                """),
                PageSeed(title: "Release Plan", sort: 2048, updatedDays: -5, viewed: .days(-1), body: """
                ## 1.0 (December)
                - Trail list, detail and map
                - Accessibility pass (MOB-5, MOB-7)

                ## 1.1 (February)
                We ship offline maps in 1.1 once MOB-4 lands.
                """),
            ]),
            PageSeed(title: "Architecture", sort: 2048, updatedDays: -9, body: """
            UIKit app, no third-party UI libraries. Data is bundled JSON plus a tile cache.
            """, children: [
                PageSeed(title: "Data Model", sort: 1024, updatedDays: -9, body: """
                ## Entities
                - **Trail**: id, name, distance, elevation gain, polyline
                - **Waypoint**: trail id, name, coordinate

                Distances are stored in metres; format with `MeasurementFormatter`.
                """),
                PageSeed(title: "Offline Maps", sort: 2048, updatedDays: -2, viewed: .hours(-1), body: """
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
                """),
            ]),
            PageSeed(title: "Meeting Notes", sort: 3072, updatedDays: -5, body: """
            Weekly notes, newest first.
            """, children: [
                PageSeed(title: "Weekly Sync", sort: 1024, updatedDays: -5, body: """
                **Attendees:** Ana, Ben, Chloe, Dev

                - MOB-3 fixed; verify on iPad mini
                - Dev to pair on MOB-5 with the accessibility checklist
                - Next: start MOB-6 after the 1.0 build
                """),
            ]),
        ],
        "Website Relaunch": [
            PageSeed(title: "Site Map", sort: 1024, updatedDays: -8, body: """
            - Home
            - Features
            - Docs
              - Getting Started
              - FAQ
            - Privacy (WEB-3)
            """),
            PageSeed(title: "Content Style Guide", sort: 2048, updatedDays: -6, body: """
            ## Voice
            Friendly, plain, outdoorsy. Short sentences.

            ## Words
            - Say **trail**, not *route*
            - Say **save**, not *bookmark*
            """),
        ],
        "Home Renovation": [
            PageSeed(title: "Budget", sort: 1024, updatedDays: -4, viewed: .days(-4), body: """
            ## Kitchen
            - Cabinets: three quotes received (HOME-1)
            - Worktop: pending

            ## Bathroom
            - Tiles: ordering this week (HOME-2)
            """),
            PageSeed(title: "Contractors", sort: 2048, updatedDays: -10, body: """
            - **Plumber:** booked for the tap and the bathroom
            - **Electrician:** quote requested
            """),
        ],
    ]
}
