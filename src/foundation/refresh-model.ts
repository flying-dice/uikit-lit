/**
 * UIRefreshControl's pull state machine (UIRefreshControl.h), without the DOM.
 *
 * The user drags a scroll view past its top edge; the control reveals as the pull grows and, when released beyond the
 * threshold, enters the refreshing state and fires `valueChanged`. The scroll view then rests 60 pt below its top, holding the
 * spinner, until `endRefreshing()`.
 */
export type UIRefreshControlPhase = 'idle' | 'pulling' | 'armed' | 'refreshing';

export const refreshMetrics = {
  /** Pull distance (pt) at which releasing starts a refresh. ESTIMATE: UIKit's trigger is private to the pan's end-of-drag handling, not observable without touches (harness/behaviour-constants-2.json). */
  threshold: 60,
  /** Where the content rests while refreshing: the control's height. Measured on UIKit: frame height 60, adjustedContentInset.top +60 while refreshing (UIScrollView, UITableView). */
  restingInset: 60,
  /** Extra control height (and resting inset) when an attributedTitle is set. Measured: frame height 81.333 with a one-line title. */
  titleExtra: 21.333,
  /** The title's alpha grows linearly with the pull: measured 0.101 per 20 pt (0.00505/pt) with a title; reaches 1 at about 198 pt. */
  titleAlphaPerPoint: 0.00505,
  /** Rubber-band: the content moves this fraction of the finger's travel past the edge. */
  resistance: 0.5,
} as const;

export class UIRefreshControlModel {
  isRefreshing = false;
  /** Distance (pt) the content is pulled past its top edge. */
  pull = 0;
  /** Resting inset while refreshing: the control's height (60, or 81.333 with a title). */
  restingInset: number = refreshMetrics.restingInset;
  /** Called when a refresh starts from a user pull (sendActions(for: .valueChanged)). */
  onRefresh: (() => void) | null = null;
  /** Called whenever phase or pull changes. */
  onChange: (() => void) | null = null;

  get phase(): UIRefreshControlPhase {
    if (this.isRefreshing) return 'refreshing';
    if (this.pull <= 0) return 'idle';
    return this.pull >= refreshMetrics.threshold ? 'armed' : 'pulling';
  }
  /** 0 … 1: how far the spinner has revealed (its spokes appear progressively until armed). */
  get progress(): number { return Math.min(1, Math.max(0, this.pull / refreshMetrics.threshold)); }

  /** The finger moved: `travel` is its distance past the edge; the content follows with resistance. */
  drag(travel: number) {
    if (this.isRefreshing) return;
    this.pull = Math.max(0, travel) * refreshMetrics.resistance;
    this.onChange?.();
  }
  /** The finger lifted: refresh when armed. */
  release() {
    if (this.isRefreshing) return;
    if (this.phase === 'armed') {
      this.isRefreshing = true;
      this.pull = this.restingInset;
      this.onChange?.();
      this.onRefresh?.();
    } else {
      this.pull = 0;
      this.onChange?.();
    }
  }
  /** beginRefreshing(): programmatic start; does not send valueChanged (as in UIKit). */
  beginRefreshing() {
    if (this.isRefreshing) return;
    this.isRefreshing = true;
    this.pull = this.restingInset;
    this.onChange?.();
  }
  /** endRefreshing() */
  endRefreshing() {
    if (!this.isRefreshing) return;
    this.isRefreshing = false;
    this.pull = 0;
    this.onChange?.();
  }
}
