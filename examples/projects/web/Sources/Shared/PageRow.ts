import { UICellAccessory, UIColor, UIFont, UIImage, UIImageSymbolConfiguration, UIListContentConfiguration, type UICollectionViewListCell } from 'uikit-lit';
import type { Page } from '../Model/Page.js';
import type { Store } from '../Store/Store.js';
import { SearchEngine } from '../Store/SearchEngine.js';
import { DateText } from './DateText.js';

/**
 * The page cell spec (§4.1.2): `doc.text` tinted with the project colour.
 * `.cell()` in Project Home and the tree; `.subtitleCell()` with secondary text in Recent and Search.
 */
export abstract class PageRow {
  static configure(cell: UICollectionViewListCell, options: { page: Page; context: PageRow.Context; store: Store }) {
    const { page, context, store } = options;
    const project = store.project(page.projectId);
    let content: UIListContentConfiguration;
    const accessories: UICellAccessory[] = [];
    if (context === 'projectHome') {
      content = UIListContentConfiguration.cell();
    } else if ('recent' in context) {
      content = UIListContentConfiguration.subtitleCell();
      content.secondaryText = ['Page', project?.name].filter((part): part is string => !!part).join(' · ');
      content.secondaryTextProperties.font = UIFont.preferredFont('subheadline');
      content.secondaryTextProperties.color = UIColor.secondaryLabel;
      accessories.push(UICellAccessory.label(DateText.viewed(context.recent.viewedAt)));
    } else {
      const { words, snippet } = context.search;
      content = UIListContentConfiguration.subtitleCell();
      const subheadline = UIFont.preferredFont('subheadline');
      if (snippet !== null) {
        content.secondaryAttributedText = SearchEngine.highlighted(snippet, { words, font: subheadline, color: UIColor.secondaryLabel });
      } else {
        const path = [project?.name, ...store.ancestorPages(page.id).map((ancestor) => ancestor.title)]
          .filter((part): part is string => !!part).join(' › ');
        content.secondaryText = path + ' · ' + DateText.updated(page.updatedAt);
      }
      content.secondaryTextProperties.font = subheadline;
      content.secondaryTextProperties.color = UIColor.secondaryLabel;
    }
    content.image = UIImage.systemImage('doc.text');
    content.imageProperties.tintColor = project?.color.uiColor ?? null;
    content.imageProperties.preferredSymbolConfiguration = UIImageSymbolConfiguration.withTextStyle('body');
    content.text = page.title;
    content.textProperties.font = UIFont.preferredFont('body');
    if (typeof context === 'object' && 'search' in context) {
      content.attributedText = SearchEngine.highlighted(page.title, { words: context.search.words, font: UIFont.preferredFont('body') });
    }
    accessories.push(UICellAccessory.disclosureIndicator({ displayed: 'whenNotEditing' }));
    cell.contentConfiguration = content;
    cell.accessories = accessories;
  }
}

export declare namespace PageRow {
  /**
   * `projectHome`: `.cell()`, icon and title only.
   * `{ recent: { viewedAt } }`: "Page · Mobile App", plus a `.label` accessory with when it was viewed (§4.6).
   * `{ search: { words, snippet } }`: title matches in bold; "Mobile App › Architecture · Updated 2 days ago", or a snippet
   * when the match is in the body (§4.16).
   */
  type Context = 'projectHome' | { recent: { viewedAt: Date } } | { search: { words: string[]; snippet: string | null } };
}
