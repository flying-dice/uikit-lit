/**
 * UICollectionViewCompositionalLayout's model (UICollectionViewCompositionalLayout.h): sizes, items, groups and
 * sections, provided per section by a section provider. Lists keep UICollectionLayoutListConfiguration; other
 * sections are rendered by <ui-collection-layout-section> with CSS grid / flex:
 *
 *   const layout = new UICollectionViewCompositionalLayout((sectionIndex, environment) => {
 *     const item = new NSCollectionLayoutItem(NSCollectionLayoutSize.of(NSCollectionLayoutDimension.fractionalWidth(1), NSCollectionLayoutDimension.fractionalHeight(1)));
 *     const width = environment.traitCollection.horizontalSizeClass === 'compact' ? 0.88 : 1 / 3;
 *     const group = NSCollectionLayoutGroup.horizontal(NSCollectionLayoutSize.of(NSCollectionLayoutDimension.fractionalWidth(width), NSCollectionLayoutDimension.fractionalHeight(1)), [item]);
 *     const section = new NSCollectionLayoutSection(group);
 *     section.orthogonalScrollingBehavior = environment.traitCollection.horizontalSizeClass === 'compact' ? 'groupPagingCentered' : 'none';
 *     return section;
 *   });
 *
 * Supported: fractional / absolute / estimated dimensions; horizontal groups (a row of items, repeated to fill the
 * section like a grid) and vertical groups (a column); interItemSpacing, interGroupSpacing, contentInsets;
 * orthogonalScrollingBehavior (continuous, paging, groupPaging, groupPagingCentered); a background decoration.
 */
import type { UITraitCollection } from '../../foundation/trait-collection.js';
import type { NSDirectionalEdgeInsets } from '../../foundation/geometry.js';
import type { UICollectionLayoutListConfiguration } from './collection-view.js';
import { listInsetForWidth } from '../../tokens/metrics.js';

/** NSCollectionLayoutDimension */
export class NSCollectionLayoutDimension {
  private constructor(readonly kind: 'fractionalWidth' | 'fractionalHeight' | 'absolute' | 'estimated', readonly value: number) {}
  static fractionalWidth(v: number) { return new NSCollectionLayoutDimension('fractionalWidth', v); }
  static fractionalHeight(v: number) { return new NSCollectionLayoutDimension('fractionalHeight', v); }
  static absolute(v: number) { return new NSCollectionLayoutDimension('absolute', v); }
  static estimated(v: number) { return new NSCollectionLayoutDimension('estimated', v); }
}

/** NSCollectionLayoutSize(widthDimension:heightDimension:) */
export class NSCollectionLayoutSize {
  constructor(readonly widthDimension: NSCollectionLayoutDimension, readonly heightDimension: NSCollectionLayoutDimension) {}
  static of(width: NSCollectionLayoutDimension, height: NSCollectionLayoutDimension) { return new NSCollectionLayoutSize(width, height); }
}

export const zeroInsets = (): NSDirectionalEdgeInsets => ({ top: 0, leading: 0, bottom: 0, trailing: 0 });

/** NSCollectionLayoutItem(layoutSize:) */
export class NSCollectionLayoutItem {
  contentInsets: NSDirectionalEdgeInsets = zeroInsets();
  constructor(readonly layoutSize: NSCollectionLayoutSize) {}
}

/** NSCollectionLayoutGroup.horizontal / .vertical */
export class NSCollectionLayoutGroup extends NSCollectionLayoutItem {
  /** Fixed spacing between the group's items (NSCollectionLayoutSpacing.fixed). */
  interItemSpacing = 0;
  private constructor(readonly axis: 'horizontal' | 'vertical', layoutSize: NSCollectionLayoutSize, readonly subitems: NSCollectionLayoutItem[], readonly count: number | null) {
    super(layoutSize);
  }
  /** horizontal(layoutSize:subitems:) */
  static horizontal(layoutSize: NSCollectionLayoutSize, subitems: NSCollectionLayoutItem[]) { return new NSCollectionLayoutGroup('horizontal', layoutSize, subitems, null); }
  /** horizontal(layoutSize:repeatingSubitem:count:) */
  static horizontalRepeating(layoutSize: NSCollectionLayoutSize, subitem: NSCollectionLayoutItem, count: number) { return new NSCollectionLayoutGroup('horizontal', layoutSize, [subitem], count); }
  static vertical(layoutSize: NSCollectionLayoutSize, subitems: NSCollectionLayoutItem[]) { return new NSCollectionLayoutGroup('vertical', layoutSize, subitems, null); }
  static verticalRepeating(layoutSize: NSCollectionLayoutSize, subitem: NSCollectionLayoutItem, count: number) { return new NSCollectionLayoutGroup('vertical', layoutSize, [subitem], count); }
}

/** NSCollectionLayoutDecorationItem.background(elementKind:) — a rounded grouped background behind the section. */
export class NSCollectionLayoutDecorationItem {
  contentInsets: NSDirectionalEdgeInsets = zeroInsets();
  private constructor(readonly elementKind: string) {}
  static background(elementKind: string) { return new NSCollectionLayoutDecorationItem(elementKind); }
}

/** UIContentInsetsReference: what a section's contentInsets are measured from. */
export type UIContentInsetsReference = 'automatic' | 'none' | 'safeArea' | 'layoutMargins' | 'readableContent';

/**
 * How far a section's contentInsets reference sits in from the collection view's edge, as CSS (`100%` is the
 * collection view's width). A collection view's layout margins are UIView's default 8 pt (it isn't a controller's
 * root view), and its readable content guide is a --ui-readable-width column (672 pt at the default text size)
 * centred within them. Measured on the Swift Projects build: inset-grouped cards sit 28 pt in on a 402 pt iPhone
 * (8 + the 20 pt list inset) and the editor's grid background, inset by the list inset from the same reference,
 * lines up with them.
 */
export function contentInsetsReferenceCSS(reference: UIContentInsetsReference): string {
  if (reference === 'readableContent') return 'max(8px, (100% - var(--ui-readable-width, 672px)) / 2)';
  if (reference === 'layoutMargins') return '8px';
  return '0px';
}

export type UICollectionLayoutSectionOrthogonalScrollingBehavior = 'none' | 'continuous' | 'continuousGroupLeadingBoundary' | 'paging' | 'groupPaging' | 'groupPagingCentered';

/** NSCollectionLayoutSection(group:), or a list section (NSCollectionLayoutSection.list(using:layoutEnvironment:)). */
export class NSCollectionLayoutSection {
  #contentInsets: NSDirectionalEdgeInsets = zeroInsets();
  /** @internal The app set contentInsets itself (a list section's default bottom spacing then gives way to it). */
  contentInsetsSetByApp = false;
  get contentInsets(): NSDirectionalEdgeInsets { return this.#contentInsets; }
  set contentInsets(insets: NSDirectionalEdgeInsets) { this.#contentInsets = insets; this.contentInsetsSetByApp = true; }
  interGroupSpacing = 0;
  orthogonalScrollingBehavior: UICollectionLayoutSectionOrthogonalScrollingBehavior = 'none';
  decorationItems: NSCollectionLayoutDecorationItem[] = [];
  /**
   * NSCollectionLayoutSection.visibleItemsInvalidationHandler: called as an orthogonal section scrolls (and once laid
   * out) with its visible items (frames in the section's scrolling content), the scroll offset and the environment.
   * Setting an item's alpha or transform applies it, as in UIKit.
   */
  visibleItemsInvalidationHandler: ((visibleItems: NSCollectionLayoutVisibleItem[], contentOffset: { x: number; y: number }, environment: NSCollectionLayoutEnvironment) => void) | null = null;
  /**
   * NSCollectionLayoutSection.contentInsetsReference: contentInsets are measured from the collection view's layout
   * margins (8 pt) or its readable content guide (contentInsetsReferenceCSS); list sections apply it too.
   */
  contentInsetsReference: UIContentInsetsReference = 'automatic';
  /** Set for list sections. */
  listConfiguration: UICollectionLayoutListConfiguration | null = null;
  constructor(readonly group: NSCollectionLayoutGroup | null) {}
  /** NSCollectionLayoutSection.list(using:layoutEnvironment:) */
  static list(configuration: UICollectionLayoutListConfiguration, environment?: NSCollectionLayoutEnvironment) {
    const s = new NSCollectionLayoutSection(null);
    s.listConfiguration = configuration;
    // Inset-grouped sections inset by the list's layout margin, which steps with the list's width (probe:
    // list-width-* fixtures). Read it to line other sections up with the cards (the Swift Project Editor grids).
    if (configuration.appearance === 'insetGrouped' && environment) {
      const inset = listInsetForWidth(environment.traitCollection.metricIdiom, environment.container.contentSize.width);
      s.contentInsets = { top: 0, leading: inset, bottom: 0, trailing: inset };
    }
    s.contentInsetsSetByApp = false;
    return s;
  }
}

/** NSCollectionLayoutVisibleItem */
export interface NSCollectionLayoutVisibleItem {
  readonly indexPath: { section: number; item: number };
  readonly frame: { x: number; y: number; width: number; height: number; midX: number; midY: number };
  readonly center: { x: number; y: number };
  readonly representedElementCategory: 'cell' | 'supplementaryView' | 'decorationView';
  alpha: number;
  /** A CSS transform (CGAffineTransform's role), e.g. 'scale(0.95)'. */
  transform: string;
  zIndex: number;
  isHidden: boolean;
}

/** NSCollectionLayoutEnvironment */
export interface NSCollectionLayoutEnvironment {
  /** contentSize; effectiveContentSize (minus the collection view's content insets, none here). */
  container: { contentSize: { width: number; height: number }; effectiveContentSize: { width: number; height: number } };
  traitCollection: UITraitCollection;
}

export type UICollectionViewCompositionalLayoutSectionProvider = (sectionIndex: number, environment: NSCollectionLayoutEnvironment) => NSCollectionLayoutSection | null;
