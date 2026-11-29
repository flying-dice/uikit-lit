/**
 * <ui-progress-view> — UIProgressView (UIProgressView.h)
 * progressViewStyle: default | bar; progress 0…1; progressTintColor; trackTintColor.
 */
import { html, css } from 'lit';
import { UIView, define } from '../../foundation/view.js';
import { metric } from '../../tokens/metrics.js';
import { cssColor, type UIColor } from '../../foundation/color.js';

export class UIProgressView extends UIView {
  static override properties = {
    ...UIView.properties,
    progress: { type: Number },
    progressViewStyle: { attribute: 'progress-view-style' },
    progressTintColor: { attribute: 'progress-tint-color' },
    trackTintColor: { attribute: 'track-tint-color' },
  };
  progress = 0;
  progressViewStyle: 'default' | 'bar' = 'default';
  /** UIProgressView's intrinsic height (no intrinsic width), as UIKit reports it. */
  override get intrinsicContentSize() {
    return { width: -1, height: metric(this.progressViewStyle === 'bar' ? 'progressViewBarHeight' : 'progressViewHeight', this.traitCollection.metricIdiom) };
  }
  /** UIProgressView(progressViewStyle:) */
  constructor(progressViewStyle?: 'default' | 'bar') {
    super();
    if (progressViewStyle) this.progressViewStyle = progressViewStyle;
  }
  progressTintColor: string | UIColor | null = null;
  trackTintColor: string | UIColor | null = null;

  /** -[UIProgressView setProgress:animated:] */
  setProgress(p: number, _animated = false) { this.progress = Math.min(1, Math.max(0, p)); }

  static override styles = [UIView.baseStyles, css`
    :host { display: block; height: var(--ui-m-progress-view-height); position: relative; overflow: hidden; border-radius: 999px; }
    :host([progress-view-style=bar]) { height: var(--ui-m-progress-view-bar-height); border-radius: 0; }
    .fill { position: absolute; top: 0; bottom: 0; inset-inline-start: 0; border-radius: inherit; transition: width 0.25s ease; }
  `];

  protected override render() {
    const bar = this.progressViewStyle === 'bar';
    const track = cssColor(this.trackTintColor, bar ? 'transparent' : 'var(--ui-color-system-fill)');
    this.style.background = track;
    this.setAttribute('role', 'progressbar');
    this.setAttribute('aria-valuenow', String(Math.round(this.progress * 100)));
    return html`<div class="fill" part="progress" style="width:${Math.min(1, Math.max(0, this.progress)) * 100}%;background:${cssColor(this.progressTintColor, 'var(--ui-tint)')}"></div>`;
  }
}
define('ui-progress-view', UIProgressView);
declare global { interface HTMLElementTagNameMap { 'ui-progress-view': UIProgressView } }
