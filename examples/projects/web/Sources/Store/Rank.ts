import type { UUID } from '../Model/StoreDocument.js';

/** Rank arithmetic for `Issue.rank`, `Project.sortIndex` and `Page.sortIndex` (§2.8). */
export abstract class Rank {
  static readonly step = 1024;
  static readonly minimumGap = 1e-9;

  /**
   * The value for an item inserted between `previous` and `next` in the list as displayed.
   * Top: `first − 1024`. Bottom: `last + 1024`. Empty list: `0`.
   */
  static between(previous: number | null, next: number | null): number {
    if (previous === null && next === null) return 0;
    if (next === null) return previous! + Rank.step;
    if (previous === null) return next - Rank.step;
    return (previous + next) / 2;
  }

  /** `max + 1024`, or `0` when there is nothing yet (new issues, Move to Bottom, new projects). */
  static after(values: number[]): number {
    return values.length ? Math.max(...values) + Rank.step : 0;
  }

  /** `min − 1024`, or `0` when there is nothing yet (Move to Top). */
  static before(values: number[]): number {
    return values.length ? Math.min(...values) - Rank.step : 0;
  }

  /** Renumbered values, `index × 1024`, keeping the order. */
  static rebalanced(count: number): number[] {
    return Array.from({ length: count }, (_, index) => index * Rank.step);
  }

  /**
   * Places `movedID` at its index in `orderedIDs` (the destination list as displayed, after
   * the move) and returns the values to write. Usually only the moved item changes. If the
   * gap to a neighbour falls below `1e-9`, every item is renumbered in one write.
   */
  static place(movedID: UUID, options: { in: UUID[]; values: Map<UUID, number> }): Map<UUID, number> {
    const { in: orderedIDs, values } = options;
    const index = orderedIDs.indexOf(movedID);
    if (index < 0) return new Map();
    const previous = index > 0 ? values.get(orderedIDs[index - 1]) ?? null : null;
    const next = index + 1 < orderedIDs.length ? values.get(orderedIDs[index + 1]) ?? null : null;
    const value = Rank.between(previous, next);
    const gapTooSmall = [previous, next].filter((v): v is number => v !== null).some((v) => Math.abs(v - value) < Rank.minimumGap);
    if (gapTooSmall) {
      const rebalanced = Rank.rebalanced(orderedIDs.length);
      return new Map(orderedIDs.map((id, i) => [id, rebalanced[i]]));
    }
    return new Map([[movedID, value]]);
  }
}
