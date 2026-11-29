/** Context shared by UICollectionView (list layout) → sections → cells. */
import { createContext } from '@lit/context';

/** UICollectionLayoutListConfiguration.Appearance */
export type UICollectionLayoutListAppearance = 'plain' | 'grouped' | 'insetGrouped' | 'sidebar' | 'sidebarPlain';

export interface ListEnvironment {
  appearance: UICollectionLayoutListAppearance;
  showsSeparators: boolean;
  isEditing: boolean;
}

export const listContext = createContext<ListEnvironment>(Symbol('ui-list-environment'));

export const defaultListEnvironment: ListEnvironment = { appearance: 'insetGrouped', showsSeparators: true, isEditing: false };

/** Cell background per appearance (UIBackgroundConfiguration.listCell() resolution). */
export function cellBackgroundColor(a: UICollectionLayoutListAppearance): string {
  switch (a) {
    case 'plain': return 'var(--ui-color-system-background)';
    case 'grouped': case 'insetGrouped': return 'var(--ui-color-secondary-system-grouped-background)';
    case 'sidebar': case 'sidebarPlain': return 'transparent';
  }
}

/** Collection view background per appearance. */
export function listBackgroundColor(a: UICollectionLayoutListAppearance): string {
  switch (a) {
    case 'plain': return 'var(--ui-color-system-background)';
    case 'grouped': case 'insetGrouped': return 'var(--ui-color-system-grouped-background)';
    case 'sidebar': return 'var(--ui-color-secondary-system-background)';
    case 'sidebarPlain': return 'var(--ui-color-system-background)';
  }
}
