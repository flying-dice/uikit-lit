/**
 * UIContentUnavailableConfiguration (UIContentUnavailableConfiguration.h): an empty state, shown by setting a view
 * controller's contentUnavailableConfiguration (nil hides it).
 *
 *   const config = UIContentUnavailableConfiguration.empty();
 *   config.image = 'tray';
 *   config.text = 'No Issues';
 *   config.button.title = 'New Issue';
 *   config.buttonProperties.primaryAction = new UIAction({ title: 'New Issue', handler: () => this.newIssue() });
 *   this.contentUnavailableConfiguration = config;
 */
import type { UIAction } from '../../foundation/menu.js';
import type { UIFont } from '../../foundation/font.js';
import type { UIColor } from '../../foundation/color.js';
import type { UIButtonConfigurationStyle } from '../atoms/button.js';

export type UIContentUnavailableButtonStyle = 'plain' | 'filled' | 'tinted' | 'gray';

/** UIContentUnavailableConfiguration.TextProperties (null keeps the system's font or colour). */
export interface UIContentUnavailableTextProperties { font: string | UIFont | null; color: string | UIColor | null }

export class UIContentUnavailableConfiguration {
  image: string | null = null;
  text: string | null = null;
  secondaryText: string | null = null;
  /** UIContentUnavailableConfiguration.textProperties: the title's font and colour (title2 emphasized, label by default). */
  textProperties: UIContentUnavailableTextProperties = { font: null, color: null };
  /** secondaryTextProperties: the secondary text's font and colour (subheadline, secondary label by default). */
  secondaryTextProperties: UIContentUnavailableTextProperties = { font: null, color: null };
  /** button: a UIButton.Configuration (e.g. `UIButton.Configuration.filled()` with a title); set a title to show it. */
  button: { title: string | null; style: UIContentUnavailableButtonStyle | UIButtonConfigurationStyle } = { title: null, style: 'filled' };
  buttonProperties: { primaryAction: UIAction | null } = { primaryAction: null };
  /** Which system configuration this started from (loading shows a spinner). */
  readonly kind: 'empty' | 'loading' | 'search';
  constructor(kind: 'empty' | 'loading' | 'search' = 'empty') { this.kind = kind; }

  static empty() { return new UIContentUnavailableConfiguration(); }

  /** UIContentUnavailableConfiguration.loading(): a spinner with "Loading…". */
  static loading() {
    const c = new UIContentUnavailableConfiguration('loading');
    c.text = 'Loading…';
    return c;
  }

  /** UIContentUnavailableConfiguration.search(): the system "No Results" state. */
  static search() {
    const c = new UIContentUnavailableConfiguration('search');
    c.image = 'magnifyingglass';
    c.text = 'No Results';
    c.secondaryText = 'Check the spelling or try a new search.';
    return c;
  }
}
