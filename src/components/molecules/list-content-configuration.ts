/**
 * UIListContentConfiguration (UIListContentConfiguration.h): the content of a list cell, header or footer.
 * A value type as in UIKit: assigning it to a cell or content view stores a copy, so mutate, then assign again.
 *
 *   const content = cell.defaultContentConfiguration();
 *   content.text = issue.title;
 *   content.secondaryTextProperties.color = 'secondaryLabel';
 *   cell.contentConfiguration = content;
 */
import type { UIImage, UIImageSymbolConfiguration } from '../../foundation/image.js';
import type { NSAttributedString } from '../../foundation/attributed-string.js';
import type { UIColor } from '../../foundation/color.js';
import type { UIFont } from '../../foundation/font.js';
import type { NSLineBreakMode } from '../../foundation/geometry.js';
import type { UIListContentConfigurationName, UIListContentTextTransform } from './list-content-view.js';

/** UIListContentConfiguration.TextProperties */
export interface UIListContentTextProperties {
  /** A text style ('body', 'title2', …) or 'system:<size>:<weight>'. */
  font: string | UIFont | null;
  color: string | UIColor | null;
  /** 0 = unlimited */
  numberOfLines: number | null;
  transform: UIListContentTextTransform | null;
  /** UIListContentConfiguration.TextProperties.alignment: natural (default), center or justified. */
  alignment: UIListContentTextAlignment | null;
  /** UIListContentConfiguration.TextProperties.lineBreakMode (byTruncatingTail by default; byTruncatingMiddle on one line keeps the end). */
  lineBreakMode: NSLineBreakMode | null;
}

/** UIListContentConfiguration.TextProperties.TextAlignment */
export type UIListContentTextAlignment = 'natural' | 'center' | 'justified';

/** UIListContentConfiguration.ImageProperties */
export interface UIListContentImageProperties {
  tintColor: string | UIColor | null;
  cornerRadius: number;
  /** maximumSize (square) */
  maximumSize: number | null;
  /** preferredSymbolConfiguration: applied to a symbol image over the cell's default (body text style, large scale). */
  preferredSymbolConfiguration: UIImageSymbolConfiguration | null;
  /** reservedLayoutSize.width */
  reservedLayoutWidth: number | null;
}

const textProps = (): UIListContentTextProperties => ({ font: null, color: null, numberOfLines: null, transform: null, alignment: null, lineBreakMode: null });

export class UIListContentConfiguration {
  text: string | null = null;
  secondaryText: string | null = null;
  /** attributedText: replaces `text` (runs with fonts, colours and image attachments). */
  attributedText: NSAttributedString | null = null;
  /** secondaryAttributedText: replaces `secondaryText`. */
  secondaryAttributedText: NSAttributedString | null = null;
  /** SF Symbol name or image URL. */
  /** An SF Symbol name, a URL, or a UIImage (e.g. drawn with UIGraphicsImageRenderer). */
  image: string | UIImage | null = null;
  textProperties: UIListContentTextProperties = textProps();
  secondaryTextProperties: UIListContentTextProperties = textProps();
  imageProperties: UIListContentImageProperties = { tintColor: null, cornerRadius: 0, maximumSize: null, reservedLayoutWidth: null, preferredSymbolConfiguration: null };
  imageToTextPadding: number | null = null;
  textToSecondaryTextHorizontalPadding: number | null = null;
  textToSecondaryTextVerticalPadding: number | null = null;
  prefersSideBySideTextAndSecondaryText: boolean | null = null;
  directionalLayoutMargins: { top: number; bottom: number } | null = null;

  constructor(readonly style: UIListContentConfigurationName = 'cell') {}

  static cell() { return new UIListContentConfiguration('cell'); }
  static subtitleCell() { return new UIListContentConfiguration('subtitleCell'); }
  static valueCell() { return new UIListContentConfiguration('valueCell'); }
  static sidebarCell() { return new UIListContentConfiguration('sidebarCell'); }
  static sidebarSubtitleCell() { return new UIListContentConfiguration('sidebarSubtitleCell'); }
  /** iOS 18 `.header()`: adapts to the list's appearance. */
  static header() { return new UIListContentConfiguration('header'); }
  static footer() { return new UIListContentConfiguration('footer'); }
  static plainHeader() { return new UIListContentConfiguration('plainHeader'); }
  static plainFooter() { return new UIListContentConfiguration('plainFooter'); }
  static groupedHeader() { return new UIListContentConfiguration('groupedHeader'); }
  static groupedFooter() { return new UIListContentConfiguration('groupedFooter'); }
  static prominentInsetGroupedHeader() { return new UIListContentConfiguration('prominentInsetGroupedHeader'); }
  static extraProminentInsetGroupedHeader() { return new UIListContentConfiguration('extraProminentInsetGroupedHeader'); }
  static sidebarHeader() { return new UIListContentConfiguration('sidebarHeader'); }

  copy(): UIListContentConfiguration {
    const c = new UIListContentConfiguration(this.style);
    c.text = this.text;
    c.secondaryText = this.secondaryText;
    c.attributedText = this.attributedText;
    c.secondaryAttributedText = this.secondaryAttributedText;
    c.image = this.image;
    c.textProperties = { ...this.textProperties };
    c.secondaryTextProperties = { ...this.secondaryTextProperties };
    c.imageProperties = { ...this.imageProperties };
    c.imageToTextPadding = this.imageToTextPadding;
    c.textToSecondaryTextHorizontalPadding = this.textToSecondaryTextHorizontalPadding;
    c.textToSecondaryTextVerticalPadding = this.textToSecondaryTextVerticalPadding;
    c.prefersSideBySideTextAndSecondaryText = this.prefersSideBySideTextAndSecondaryText;
    c.directionalLayoutMargins = this.directionalLayoutMargins ? { ...this.directionalLayoutMargins } : null;
    return c;
  }
}
