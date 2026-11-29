/**
 * UITraitCollection (UITraitCollection.h / UIInterface.h, iOS 18.6 SDK).
 *
 * Traits flow down the element tree exactly as they flow down UIKit's view hierarchy:
 * every UIView consumes its parent's collection, applies `traitOverrides`, and provides
 * the result to its descendants. Elements whose overrides change appearance-affecting
 * traits re-declare the CSS custom properties that dynamic colors, fonts and metrics
 * resolve through — the web equivalent of UIKit re-resolving dynamic providers.
 */
import { createContext } from '@lit/context';
import type { UIContentSizeCategory } from '../tokens/typography.js';

export type UIUserInterfaceIdiom = 'unspecified' | 'phone' | 'pad' | 'tv' | 'carPlay' | 'mac' | 'vision';
export type UIUserInterfaceStyle = 'unspecified' | 'light' | 'dark';
export type UIUserInterfaceSizeClass = 'unspecified' | 'compact' | 'regular';
export type UIAccessibilityContrast = 'unspecified' | 'normal' | 'high';
export type UIUserInterfaceLevel = 'unspecified' | 'base' | 'elevated';
export type UITraitEnvironmentLayoutDirection = 'unspecified' | 'leftToRight' | 'rightToLeft';
export type UILegibilityWeight = 'unspecified' | 'regular' | 'bold';
export type UIUserInterfaceActiveAppearance = 'unspecified' | 'inactive' | 'active';
export type UIDisplayGamut = 'unspecified' | 'SRGB' | 'P3';

export interface UITraitValues {
  userInterfaceIdiom: UIUserInterfaceIdiom;
  userInterfaceStyle: UIUserInterfaceStyle;
  horizontalSizeClass: UIUserInterfaceSizeClass;
  verticalSizeClass: UIUserInterfaceSizeClass;
  preferredContentSizeCategory: UIContentSizeCategory;
  accessibilityContrast: UIAccessibilityContrast;
  userInterfaceLevel: UIUserInterfaceLevel;
  layoutDirection: UITraitEnvironmentLayoutDirection;
  legibilityWeight: UILegibilityWeight;
  activeAppearance: UIUserInterfaceActiveAppearance;
  displayGamut: UIDisplayGamut;
  displayScale: number;
}

const DEFAULTS: UITraitValues = {
  userInterfaceIdiom: 'pad',
  userInterfaceStyle: 'light',
  horizontalSizeClass: 'regular',
  verticalSizeClass: 'regular',
  preferredContentSizeCategory: 'large',
  accessibilityContrast: 'normal',
  userInterfaceLevel: 'base',
  layoutDirection: 'leftToRight',
  legibilityWeight: 'regular',
  activeAppearance: 'active',
  displayGamut: 'P3',
  displayScale: 2,
};

export class UITraitCollection implements Readonly<UITraitValues> {
  readonly userInterfaceIdiom!: UIUserInterfaceIdiom;
  readonly userInterfaceStyle!: UIUserInterfaceStyle;
  readonly horizontalSizeClass!: UIUserInterfaceSizeClass;
  readonly verticalSizeClass!: UIUserInterfaceSizeClass;
  readonly preferredContentSizeCategory!: UIContentSizeCategory;
  readonly accessibilityContrast!: UIAccessibilityContrast;
  readonly userInterfaceLevel!: UIUserInterfaceLevel;
  readonly layoutDirection!: UITraitEnvironmentLayoutDirection;
  readonly legibilityWeight!: UILegibilityWeight;
  readonly activeAppearance!: UIUserInterfaceActiveAppearance;
  readonly displayGamut!: UIDisplayGamut;
  readonly displayScale!: number;

  /** UITraitCollection(_ values) or, as in Swift's UITraitCollection { traits in … }, a mutations closure. */
  constructor(values: Partial<UITraitValues> | ((traits: Partial<UITraitValues>) => void) = {}) {
    let v: Partial<UITraitValues>;
    if (typeof values === 'function') { v = {}; values(v); } else v = values;
    Object.assign(this, DEFAULTS, v);
    Object.freeze(this);
  }

  /** UITraitCollection(traitsFrom:) — later collections win. */
  static traitsFrom(collections: Array<UITraitCollection | Partial<UITraitValues>>): UITraitCollection {
    return new UITraitCollection(Object.assign({}, ...collections.map((c) => ({ ...c }))));
  }

  /** -[UITraitCollection traitCollectionByModifyingTraits:] */
  modifyingTraits(mutations: Partial<UITraitValues>): UITraitCollection {
    const clean = Object.fromEntries(Object.entries(mutations).filter(([, v]) => v !== undefined && v !== 'unspecified'));
    return new UITraitCollection({ ...this, ...clean });
  }

  /** -[UITraitCollection containsTraitsInCollection:] */
  containsTraits(other: Partial<UITraitValues>): boolean {
    return Object.entries(other).every(([k, v]) => v === 'unspecified' || this[k as keyof UITraitValues] === v);
  }

  /** -[UITraitCollection hasDifferentColorAppearanceComparedToTraitCollection:] */
  hasDifferentColorAppearance(other?: UITraitCollection): boolean {
    if (!other) return true;
    return this.userInterfaceStyle !== other.userInterfaceStyle
      || this.accessibilityContrast !== other.accessibilityContrast
      || this.userInterfaceLevel !== other.userInterfaceLevel;
  }

  /** Whether CSS variables must be re-declared for `other` → `this`. */
  hasDifferentResolvedAppearance(other?: UITraitCollection): boolean {
    if (!other) return true;
    return this.hasDifferentColorAppearance(other)
      || this.userInterfaceIdiom !== other.userInterfaceIdiom
      || this.preferredContentSizeCategory !== other.preferredContentSizeCategory
      || this.horizontalSizeClass !== other.horizontalSizeClass
      || this.verticalSizeClass !== other.verticalSizeClass
      || this.legibilityWeight !== other.legibilityWeight
      || this.displayScale !== other.displayScale;
  }

  get isDark() { return this.userInterfaceStyle === 'dark'; }
  get isHighContrast() { return this.accessibilityContrast === 'high'; }
  get isElevated() { return this.userInterfaceLevel === 'elevated'; }
  get isRTL() { return this.layoutDirection === 'rightToLeft'; }
  /** UIKit metric tables exist for phone and pad; everything else maps to the closer one. */
  get metricIdiom(): 'phone' | 'pad' { return this.userInterfaceIdiom === 'phone' ? 'phone' : 'pad'; }

  /** UIContentSizeCategoryIsAccessibilityCategory */
  get isAccessibilityCategory() { return this.preferredContentSizeCategory.startsWith('accessibility'); }

  static readonly default = new UITraitCollection();
  /** UITraitCollection.current — set while resolving a dynamic provider. */
  static current: UITraitCollection = UITraitCollection.default;
}

/** Payload carried down the tree: traits plus the inherited UIView.tintColor. */
export interface TraitEnvironment {
  traitCollection: UITraitCollection;
  /** CSS color expression for the inherited tint (UIView.tintColor inherits through superviews). */
  tintColor: string | null;
  tintAdjustmentMode: 'automatic' | 'normal' | 'dimmed';
}

export const traitEnvironmentContext = createContext<TraitEnvironment>(Symbol('ui-trait-environment'));

export const rootTraitEnvironment: TraitEnvironment = {
  traitCollection: UITraitCollection.default,
  tintColor: null,
  tintAdjustmentMode: 'automatic',
};
