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

export type UIContentUnavailableButtonStyle = 'plain' | 'filled' | 'tinted' | 'gray';

export class UIContentUnavailableConfiguration {
  image: string | null = null;
  text: string | null = null;
  secondaryText: string | null = null;
  /** button: a UIButton.Configuration; set a title to show it. */
  button: { title: string | null; style: UIContentUnavailableButtonStyle } = { title: null, style: 'filled' };
  buttonProperties: { primaryAction: UIAction | null } = { primaryAction: null };

  static empty() { return new UIContentUnavailableConfiguration(); }

  /** UIContentUnavailableConfiguration.search(): the system "No Results" state. */
  static search() {
    const c = new UIContentUnavailableConfiguration();
    c.image = 'magnifyingglass';
    c.text = 'No Results';
    c.secondaryText = 'Check the spelling or try a new search.';
    return c;
  }
}
