import { Calendar } from 'uikit-lit';
import { StoreDocument, type UUID } from '../Model/StoreDocument.js';
import { Person } from '../Model/Person.js';
import { Label } from '../Model/Label.js';
import { Project } from '../Model/Project.js';
import { Issue } from '../Model/Issue.js';
import { Page } from '../Model/Page.js';
import { IssueType } from '../Model/IssueType.js';
import { IssueStatus } from '../Model/IssueStatus.js';
import { IssuePriority } from '../Model/IssuePriority.js';
import { ProjectColor } from '../Model/ProjectColor.js';
import { DateOnly } from '../Model/DateOnly.js';
import { AppClock } from '../App/AppClock.js';

/**
 * The sample data from §9. Dates are offsets from the moment of seeding, so the sample
 * always looks current (D20). IDs are generated at seed time.
 */
export abstract class SeedData {
  /** A fresh document containing only the sample data. */
  static document(now: Date = AppClock.now, calendar: Calendar = Calendar.current): StoreDocument {
    const document = new StoreDocument();
    SeedData.add(document, now, calendar);
    document.seededAt = now;
    return document;
  }

  /**
   * Adds the sample projects to `document` without touching other data (Restore Sample Data).
   * Existing people and labels with the same names are reused. A project key that is
   * already taken gets a numeric suffix (MOB → MOB2).
   */
  static add(document: StoreDocument, now: Date = AppClock.now, calendar: Calendar = Calendar.current) {
    const offsets = new Offsets(now, calendar);

    const personIDs = new Map<string, UUID>();
    for (const name of people) {
      const existing = document.people.find((p) => p.name === name);
      if (existing) {
        personIDs.set(name, existing.id);
      } else {
        const person = new Person({ id: crypto.randomUUID(), name, createdAt: offsets.days(-30) });
        document.people.push(person);
        personIDs.set(name, person.id);
      }
    }

    const labelIDs = new Map<string, UUID>();
    for (const name of labels) {
      const existing = document.labels.find((l) => l.name === name);
      if (existing) {
        labelIDs.set(name, existing.id);
      } else {
        const label = new Label({ id: crypto.randomUUID(), name, createdAt: offsets.days(-30) });
        document.labels.push(label);
        labelIDs.set(name, label.id);
      }
    }

    const baseSortIndex = document.projects.length ? Math.max(...document.projects.map((p) => p.sortIndex)) : 0;
    for (const seed of projects) {
      const key = SeedData.availableKey(seed.key, document);
      const projectIssues = issues.filter((issue) => issue.key.startsWith(seed.key + '-'));
      const project = new Project({
        id: crypto.randomUUID(),
        name: seed.name,
        key,
        summary: seed.summary,
        symbolName: seed.symbol,
        color: seed.color,
        sortIndex: baseSortIndex + seed.sortIndex,
        nextIssueNumber: projectIssues.length + 1,
        isArchived: false,
        archivedAt: null,
        createdAt: offsets.days(seed.createdDays),
        updatedAt: offsets.days(seed.createdDays),
      });
      document.projects.push(project);

      for (const issue of projectIssues) {
        const number = Number(issue.key.split('-').at(-1)) || 0;
        document.issues.push(new Issue({
          id: crypto.randomUUID(),
          projectId: project.id,
          number,
          type: issue.type,
          title: issue.title,
          descriptionMarkdown: descriptions[issue.key] ?? '',
          status: issue.status,
          priority: issue.priority,
          assigneeId: issue.assignee ? personIDs.get(issue.assignee) ?? null : null,
          labelIds: issue.labels.flatMap((name) => labelIDs.get(name) ?? []),
          dueDate: issue.dueDays === null ? null : DateOnly.string(offsets.days(issue.dueDays), calendar),
          rank: issue.rank,
          createdAt: offsets.date(issue.created),
          updatedAt: offsets.date(issue.updated),
          completedAt: issue.completed ? offsets.date(issue.completed) : null,
          lastViewedAt: issue.viewed ? offsets.date(issue.viewed) : null,
        }));
      }

      for (const page of pages[seed.name] ?? []) {
        SeedData.append(page, null, project.id, document, offsets);
      }
    }
  }

  private static append(seed: PageSeed, parentId: UUID | null, projectId: UUID, document: StoreDocument, offsets: Offsets) {
    const updated = offsets.days(seed.updatedDays);
    const page = new Page({
      id: crypto.randomUUID(),
      projectId,
      parentId,
      title: seed.title,
      bodyMarkdown: seed.body,
      sortIndex: seed.sort,
      createdAt: updated,
      updatedAt: updated,
      lastViewedAt: seed.viewed ? offsets.date(seed.viewed) : null,
    });
    document.pages.push(page);
    for (const child of seed.children ?? []) {
      SeedData.append(child, page.id, projectId, document, offsets);
    }
  }

  private static availableKey(key: string, document: StoreDocument): string {
    const taken = new Set(document.projects.map((p) => p.key));
    if (!taken.has(key)) return key;
    for (let suffix = 2; suffix <= 9; suffix++) {
      const candidate = key.slice(0, 4) + String(suffix);
      if (!taken.has(candidate)) return candidate;
    }
    return key;
  }
}

// MARK: - Offsets

/** SeedData.Offset: `.days(n)`, `.hours(n)` or `.minutes(n)` from the moment of seeding. */
type Offset = { days: number } | { hours: number } | { minutes: number };
const days = (value: number): Offset => ({ days: value });
const hours = (value: number): Offset => ({ hours: value });
const minutes = (value: number): Offset => ({ minutes: value });

class Offsets {
  constructor(readonly now: Date, readonly calendar: Calendar) {}

  days(value: number): Date {
    return this.calendar.date({ byAdding: 'day', value, to: this.now }) ?? this.now;
  }

  date(offset: Offset): Date {
    if ('days' in offset) return this.days(offset.days);
    if ('hours' in offset) return new Date(this.now.getTime() + offset.hours * 3600_000);
    return new Date(this.now.getTime() + offset.minutes * 60_000);
  }
}

// MARK: - Data (§9)

interface ProjectSeed {
  name: string;
  key: string;
  symbol: string;
  color: ProjectColor;
  summary: string;
  sortIndex: number;
  createdDays: number;
}

interface IssueSeed {
  key: string;
  type: IssueType;
  title: string;
  status: IssueStatus;
  priority: IssuePriority;
  assignee: string | null;
  labels: string[];
  dueDays: number | null;
  rank: number;
  created: Offset;
  updated: Offset;
  completed: Offset | null;
  viewed: Offset | null;
}

interface PageSeed {
  title: string;
  sort: number;
  updatedDays: number;
  viewed?: Offset | null;
  body: string;
  children?: PageSeed[];
}

const people = ['Ana Silva', 'Ben Okafor', 'Chloe Martin', 'Dev Patel'];

const labels = [
  'accessibility', 'bathroom', 'budget', 'content', 'design', 'docs',
  'ipad', 'kitchen', 'onboarding', 'performance', 'seo',
];

const projects: ProjectSeed[] = [
  { name: 'Mobile App', key: 'MOB', symbol: 'iphone', color: ProjectColor.blue,
    summary: 'Native iOS app for the Trailhead hiking guide.', sortIndex: 1024, createdDays: -30 },
  { name: 'Website Relaunch', key: 'WEB', symbol: 'globe', color: ProjectColor.green,
    summary: 'New marketing site and docs for the Trailhead launch.', sortIndex: 2048, createdDays: -26 },
  { name: 'Home Renovation', key: 'HOME', symbol: 'house', color: ProjectColor.orange,
    summary: 'Kitchen and bathroom refresh, spring 2027.', sortIndex: 3072, createdDays: -20 },
];

const { task, bug, story } = IssueType;
const { todo, inProgress, done } = IssueStatus;
const { low, medium, high } = IssuePriority;

const issues: IssueSeed[] = [
  { key: 'MOB-1', type: story, title: 'Trail list loads from bundled dataset', status: done, priority: medium,
    assignee: 'Ana Silva', labels: ['performance'], dueDays: null, rank: 256,
    created: days(-28), updated: days(-20), completed: days(-20), viewed: null },
  { key: 'MOB-2', type: task, title: 'Set up app icon and launch screen', status: done, priority: low,
    assignee: 'Chloe Martin', labels: ['design'], dueDays: null, rank: 512,
    created: days(-27), updated: days(-15), completed: days(-15), viewed: null },
  { key: 'MOB-3', type: bug, title: 'Map pins disappear after rotating iPad', status: done, priority: high,
    assignee: 'Ben Okafor', labels: ['ipad'], dueDays: null, rank: 768,
    created: days(-14), updated: days(-6), completed: days(-6), viewed: null },
  { key: 'MOB-4', type: story, title: 'Offline map downloads for saved trails', status: inProgress, priority: high,
    assignee: 'Ana Silva', labels: ['performance'], dueDays: 13, rank: 1024,
    created: days(-12), updated: hours(-2), completed: null, viewed: minutes(-30) },
  { key: 'MOB-5', type: bug, title: 'VoiceOver reads distance as “km” instead of “kilometres”', status: inProgress, priority: medium,
    assignee: 'Dev Patel', labels: ['accessibility'], dueDays: 4, rank: 2048,
    created: days(-6), updated: days(-1), completed: null, viewed: hours(-3) },
  { key: 'MOB-6', type: story, title: 'Onboarding: ask for location only when the map opens', status: todo, priority: medium,
    assignee: null, labels: ['onboarding'], dueDays: null, rank: 3072,
    created: days(-9), updated: days(-9), completed: null, viewed: null },
  { key: 'MOB-7', type: task, title: 'Support Dynamic Type in trail detail header', status: todo, priority: medium,
    assignee: 'Dev Patel', labels: ['accessibility'], dueDays: null, rank: 4096,
    created: days(-8), updated: days(-8), completed: null, viewed: null },
  { key: 'MOB-8', type: bug, title: 'Elevation chart clips at largest text size', status: todo, priority: low,
    assignee: null, labels: ['accessibility', 'ipad'], dueDays: null, rank: 5120,
    created: days(-5), updated: days(-5), completed: null, viewed: null },
  { key: 'MOB-9', type: task, title: 'Add keyboard shortcuts for map zoom on iPad', status: todo, priority: low,
    assignee: 'Ben Okafor', labels: ['ipad'], dueDays: null, rank: 6144,
    created: days(-3), updated: days(-3), completed: null, viewed: null },
  { key: 'WEB-1', type: task, title: 'Choose static site generator', status: done, priority: medium,
    assignee: 'Ben Okafor', labels: [], dueDays: null, rank: 256,
    created: days(-25), updated: days(-18), completed: days(-18), viewed: null },
  { key: 'WEB-2', type: story, title: 'Landing page hero and download button', status: inProgress, priority: high,
    assignee: 'Chloe Martin', labels: ['design', 'content'], dueDays: 9, rank: 1024,
    created: days(-10), updated: hours(-5), completed: null, viewed: days(-2) },
  { key: 'WEB-3', type: task, title: 'Write privacy policy page', status: todo, priority: high,
    assignee: 'Ana Silva', labels: ['content'], dueDays: 16, rank: 2048,
    created: days(-7), updated: days(-7), completed: null, viewed: null },
  { key: 'WEB-4', type: bug, title: 'Docs search returns stale results', status: todo, priority: medium,
    assignee: 'Ben Okafor', labels: ['docs'], dueDays: null, rank: 3072,
    created: days(-4), updated: days(-4), completed: null, viewed: null },
  { key: 'WEB-5', type: task, title: 'Add Open Graph images for social sharing', status: todo, priority: low,
    assignee: null, labels: ['seo'], dueDays: null, rank: 4096,
    created: days(-2), updated: days(-2), completed: null, viewed: null },
  { key: 'HOME-1', type: task, title: 'Get three quotes for kitchen cabinets', status: done, priority: medium,
    assignee: 'Chloe Martin', labels: ['kitchen', 'budget'], dueDays: null, rank: 256,
    created: days(-18), updated: days(-4), completed: days(-4), viewed: null },
  { key: 'HOME-2', type: task, title: 'Order bathroom tiles', status: inProgress, priority: high,
    assignee: null, labels: ['bathroom', 'budget'], dueDays: 3, rank: 1024,
    created: days(-11), updated: days(-1), completed: null, viewed: null },
  { key: 'HOME-3', type: bug, title: 'Fix leaking kitchen tap', status: todo, priority: high,
    assignee: null, labels: ['kitchen'], dueDays: -2, rank: 2048,
    created: days(-6), updated: days(-6), completed: null, viewed: null },
  { key: 'HOME-4', type: task, title: 'Pick paint colours for the hallway', status: todo, priority: low,
    assignee: null, labels: [], dueDays: null, rank: 3072,
    created: days(-1), updated: days(-1), completed: null, viewed: null },
];

const descriptions: Record<string, string> = {
  'MOB-4': `Let hikers save a trail's map tiles to use with no signal.

## Acceptance criteria
- Download from trail detail; show progress and allow cancel
- Saved trails work in Airplane Mode
- Storage is listed in Settings › Downloads

Blocked by MOB-3 until pin rendering is stable. Design notes are on the Offline Maps page.`,
  'MOB-5': `VoiceOver says "12 km" as "twelve k m". Use \`MeasurementFormatter\` with \`.long\` unit style
for the accessibility label only; keep the short form on screen.`,
  'MOB-8': `At AX5 the y-axis labels overflow the chart frame. The chart still clips offline when
tiles are cached, so it isn't a network race.

- [ ] Reproduce on iPhone SE
- [ ] Try \`UIFontMetrics\` scaling with a max size`,
  'WEB-2': `Hero image, one-line pitch and an **App Store** button. Keep the page under 200 KB.
See the Content Style Guide page for tone.`,
  'HOME-3': `Drips about once a second. Washer or cartridge? Ask the plumber when they come for HOME-2.`,
};

const pages: Record<string, PageSeed[]> = {
  'Mobile App': [
    { title: 'Product Brief', sort: 1024, updatedDays: -12, body: `Trailhead helps hikers find, follow and save trails.

## Goals
- Fast trail search with no account
- Clear elevation and distance at a glance
- Works in the backcountry`, children: [
      { title: 'Personas', sort: 1024, updatedDays: -12, body: `## Weekend Walker
Plans on Friday night, wants an easy 5 km loop.

## Peak Bagger
Cares about elevation gain and summit times.` },
      { title: 'Release Plan', sort: 2048, updatedDays: -5, viewed: days(-1), body: `## 1.0 (December)
- Trail list, detail and map
- Accessibility pass (MOB-5, MOB-7)

## 1.1 (February)
We ship offline maps in 1.1 once MOB-4 lands.` },
    ] },
    { title: 'Architecture', sort: 2048, updatedDays: -9, body: `UIKit app, no third-party UI libraries. Data is bundled JSON plus a tile cache.`, children: [
      { title: 'Data Model', sort: 1024, updatedDays: -9, body: `## Entities
- **Trail**: id, name, distance, elevation gain, polyline
- **Waypoint**: trail id, name, coordinate

Distances are stored in metres; format with \`MeasurementFormatter\`.` },
      { title: 'Offline Maps', sort: 2048, updatedDays: -2, viewed: hours(-1), body: `## Goal
Hikers can open a saved trail's map with no signal, so they can keep
navigating when coverage drops.

## Approach
- Download tiles per trail from the bundled style; MOB-4 tracks the work.
- Cap storage at 500 MB; oldest trails are evicted first.

### Open questions
- [ ] Pre-fetch neighbouring trails?
- [x] Use a background URLSession

> Keep the download UI out of onboarding.` },
    ] },
    { title: 'Meeting Notes', sort: 3072, updatedDays: -5, body: `Weekly notes, newest first.`, children: [
      { title: 'Weekly Sync', sort: 1024, updatedDays: -5, body: `**Attendees:** Ana, Ben, Chloe, Dev

- MOB-3 fixed; verify on iPad mini
- Dev to pair on MOB-5 with the accessibility checklist
- Next: start MOB-6 after the 1.0 build` },
    ] },
  ],
  'Website Relaunch': [
    { title: 'Site Map', sort: 1024, updatedDays: -8, body: `- Home
- Features
- Docs
  - Getting Started
  - FAQ
- Privacy (WEB-3)` },
    { title: 'Content Style Guide', sort: 2048, updatedDays: -6, body: `## Voice
Friendly, plain, outdoorsy. Short sentences.

## Words
- Say **trail**, not *route*
- Say **save**, not *bookmark*` },
  ],
  'Home Renovation': [
    { title: 'Budget', sort: 1024, updatedDays: -4, viewed: days(-4), body: `## Kitchen
- Cabinets: three quotes received (HOME-1)
- Worktop: pending

## Bathroom
- Tiles: ordering this week (HOME-2)` },
    { title: 'Contractors', sort: 2048, updatedDays: -10, body: `- **Plumber:** booked for the tap and the bathroom
- **Electrician:** quote requested` },
  ],
};
