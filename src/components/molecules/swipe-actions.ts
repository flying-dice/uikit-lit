/**
 * UISwipeActionsConfiguration / UIContextualAction (UISwipeActionsConfiguration.h, UIContextualAction.h).
 * Lists ask for them through UICollectionLayoutListConfiguration's leading / trailing swipe-actions providers.
 *
 *   config.trailingSwipeActionsConfigurationProvider = (indexPath) => {
 *     const remove = new UIContextualAction('destructive', 'Delete', (action, view, completion) => { store.delete(id); completion(true); });
 *     remove.image = 'trash';
 *     return new UISwipeActionsConfiguration([remove]);
 *   };
 */
import type { UIImage } from '../../foundation/image.js';
import type { UIColor } from '../../foundation/color.js';

export type UIContextualActionStyle = 'normal' | 'destructive';

export type UIContextualActionHandler = (action: UIContextualAction, sourceView: HTMLElement, completion: (actionPerformed: boolean) => void) => void;

export class UIContextualAction {
  /** SF Symbol name; when set, the button shows the image (the title stays its accessibility label). */
  image: string | UIImage | null = null;
  /** Defaults: systemRed for .destructive, systemGray for .normal. */
  backgroundColor: string | UIColor | null = null;
  constructor(readonly style: UIContextualActionStyle, public title: string | null, readonly handler: UIContextualActionHandler) {}
}

export class UISwipeActionsConfiguration {
  /** A full swipe performs the first action (outermost for trailing actions). */
  performsFirstActionWithFullSwipe = true;
  constructor(readonly actions: UIContextualAction[]) {}
}
