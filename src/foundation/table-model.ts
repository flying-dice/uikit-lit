/**
 * UITableView's section/row bookkeeping, DOM-free: the counts a data source reports become index paths and flat
 * identifiers (the identity the collection-view machinery behind the table keys its cells on).
 */
export interface UITableViewDataSourceCounts {
  numberOfSections?(): number;
  numberOfRowsInSection(section: number): number;
}

/** NSIndexPath(row:section:) as UITableView uses it. `item` mirrors the collection view's name for the same value. */
export class UITableIndexPath {
  constructor(readonly section: number, readonly row: number) {}
  get item() { return this.row; }
  equals(o: UITableIndexPath | null | undefined) { return !!o && o.section === this.section && o.row === this.row; }
}

export const tableRowId = (section: number, row: number) => `${section}.${row}`;

/** Reads the data source once: `[rowsInSection0, rowsInSection1, …]` (numberOfSections defaults to 1, as in UIKit). */
export function readTableCounts(ds: UITableViewDataSourceCounts): number[] {
  const sections = ds.numberOfSections?.() ?? 1;
  return Array.from({ length: Math.max(0, sections) }, (_, s) => Math.max(0, ds.numberOfRowsInSection(s)));
}

/** All row index paths in order. */
export function allRows(counts: number[]): UITableIndexPath[] {
  return counts.flatMap((n, s) => Array.from({ length: n }, (_, r) => new UITableIndexPath(s, r)));
}

/** The row after / before a path across sections, or null at the ends. */
export function nextRow(counts: number[], p: UITableIndexPath): UITableIndexPath | null {
  const rows = allRows(counts), i = rows.findIndex((x) => x.equals(p));
  return i >= 0 && i + 1 < rows.length ? rows[i + 1] : null;
}
export function previousRow(counts: number[], p: UITableIndexPath): UITableIndexPath | null {
  const rows = allRows(counts), i = rows.findIndex((x) => x.equals(p));
  return i > 0 ? rows[i - 1] : null;
}

/** Keeps a selection valid across reloads: drops paths that no longer exist. */
export function validSelection<P extends { section: number; row: number }>(counts: number[], paths: P[]): P[] {
  return paths.filter((p) => p.section < counts.length && p.row < counts[p.section]);
}

/** UITableViewCell.AccessoryType */
export type UITableViewCellAccessoryType = 'none' | 'disclosureIndicator' | 'detailDisclosureButton' | 'checkmark' | 'detailButton';
