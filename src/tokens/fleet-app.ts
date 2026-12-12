/**
 * The Fleet app look the fifteen approved NeoCloud cards share, as data.
 *
 * Measured on the product owner's approved cards (neocloud-apps/design/2026-12-03-migration-review: Services,
 * Containers, DNS, Processes, Notebooks, Todos and Notes): a #f2f2f7 canvas with white islands, slate secondary text,
 * green / red / orange / purple state tones on pale washes. The cards are light only; dark values are the reviewed
 * dark Fleet builds' palette (services-fleet-*-dark). The accent differs per app: apps set it on the window
 * (`tint-color`), and these are the defaults. `assets/styles/fleet-base.css` publishes the values as `--fleet-*`
 * custom properties and `test/fleet-base.test.ts` keeps the two equal.
 */

/** One colour in light and dark appearance, as CSS colour values. */
export interface FleetAppColor { light: string; dark: string }

/** Colours by their `--fleet-*` custom property name. */
export const fleetAppColors = {
  /** The default accent; each app's card has its own (`<ui-window tint-color>`). */
  'tint': { light: '#0066cc', dark: '#409cff' },
  'label': { light: '#101116', dark: '#f5f5fb' },
  'label-secondary': { light: '#515c70', dark: '#babecd' },
  'label-tertiary': { light: '#8e95a3', dark: '#7c8090' },
  'separator': { light: '#e4e4eb', dark: '#3a3a44' },
  /** Controls on an island: a switch's off track. */
  'fill': { light: 'rgb(118 118 128 / 0.16)', dark: 'rgb(118 118 128 / 0.32)' },
  /** The canvas: the window and its panes. */
  'background-grouped': { light: '#f2f2f7', dark: '#1c1c22' },
  /** An island: rows, search fields, round toolbar buttons. */
  'background-grouped-row': { light: '#ffffff', dark: '#28282e' },
  /** Menus, sheets and popovers. */
  'background-elevated': { light: '#ffffff', dark: '#2c2c33' },
  /** State tones (pills, tiles, state words). */
  'green': { light: '#006b50', dark: '#86dfbc' },
  'red': { light: '#a52436', dark: '#ffa4ae' },
  'orange': { light: '#9c4e05', dark: '#ffbd7a' },
  'purple': { light: '#5e53f5', dark: '#b8aefc' },
  /** A blue tone beside the accent (the Notebooks card's research tile). */
  'blue': { light: '#155ba3', dark: '#82baff' },
  /** Marked text in a reading, `==highlight==` (the Notebooks prototype's highlight: yellow at 30 %). */
  'highlight': { light: 'rgb(255 204 0 / 0.3)', dark: 'rgb(255 204 0 / 0.3)' },
  /** Kinds told apart by colour: Agents' program tiles, and the teal accents of the Notebooks, DNS, Services and Telemetry cards. */
  'teal': { light: '#00788a', dark: '#72d6e0' },
  /** Two more kinds told apart by colour: the Telemetry card's Host (mint, the darker green-blue) and Backend (violet) layers. */
  'mint': { light: '#0c6d70', dark: '#6fd0d2' },
  'violet': { light: '#813fb3', dark: '#d0a2f2' },
  /** Program output on a dark island (Containers' logs, Terminal): the same navy in both appearances. */
  'console': { light: '#12192b', dark: '#12192b' },
} as const satisfies Record<string, FleetAppColor>;

export type FleetAppColorName = keyof typeof fleetAppColors;

/** One step of the type ramp: weight, size and line height. */
export interface FleetAppFont { weight: 400 | 600 | 700; size: number; lineHeight: number; monospaced?: true }

/** The cards' type ramp (the iOS sizes), by its `--fleet-font-*` custom property name. */
export const fleetAppTypeRamp = {
  'large-title': { weight: 700, size: 34, lineHeight: 41 },
  /** A detail pane's item title under its tile (the DNS, Keychain and Skills cards). */
  'title1': { weight: 700, size: 28, lineHeight: 34 },
  /** An inspector's item name beside its tile (the Containers, Processes and Services cards: about 22 pt, semibold). */
  'title2': { weight: 600, size: 22, lineHeight: 28 },
  'title3': { weight: 600, size: 20, lineHeight: 25 },
  'headline': { weight: 600, size: 17, lineHeight: 22 },
  'body': { weight: 400, size: 17, lineHeight: 22 },
  'subheadline': { weight: 400, size: 15, lineHeight: 20 },
  'subheadline-bold': { weight: 600, size: 15, lineHeight: 20 },
  'footnote': { weight: 400, size: 13, lineHeight: 18 },
  /** Caption 1: the smallest text on the cards (the Telemetry card's trace ID, set in the mono face). */
  'caption': { weight: 400, size: 12, lineHeight: 16 },
  'mono': { weight: 400, size: 15, lineHeight: 20, monospaced: true },
  'mono-small': { weight: 400, size: 13, lineHeight: 18, monospaced: true },
  /** A monospaced name as a reading's large title (the Telemetry card's call, notes.search). */
  'mono-large-title': { weight: 400, size: 34, lineHeight: 41, monospaced: true },
} as const satisfies Record<string, FleetAppFont>;

export type FleetAppFontName = keyof typeof fleetAppTypeRamp;
