/**
 * App registry. An app is a factory that returns its root element (usually a UIKit container such as
 * <ui-split-view-controller> or <ui-tab-bar-controller>); the simulator keeps it alive while backgrounded.
 */
import type { SystemSettings } from './system';

export interface AppContext {
  system: SystemSettings;
  /** Return to the home screen (the home gesture). */
  goHome(): void;
}

export interface AppDefinition {
  id: string;
  name: string;
  /** SF Symbol name for the icon glyph. */
  symbol: string;
  /** Icon background gradient, top → bottom. */
  colors: [string, string];
  glyphColor?: string;
  inDock?: boolean;
  create(ctx: AppContext): HTMLElement;
}

const registry: AppDefinition[] = [];

export function registerApp(app: AppDefinition) {
  if (!registry.some((a) => a.id === app.id)) registry.push(app);
}

export function installedApps(): AppDefinition[] {
  return registry;
}
