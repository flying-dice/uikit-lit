import {
  NSAttributedString, NSMutableAttributedString, NSMutableParagraphStyle, NSTextAttachment, NSTextTab, UIColor, UIFont,
  UIFontMetrics, UIImage, UIImageSymbolConfiguration,
  type NSAttributes, type UIFontDescriptorSymbolicTrait, type UITraitCollection,
} from 'uikit-lit';
import type { UUID } from '../Model/StoreDocument.js';

/** `String.trimmingCharacters(in: .whitespaces)`: spaces (Unicode Zs) and tabs. */
function trimmingWhitespaces(text: string): string {
  return text.replace(/^[\t\p{Zs}]+|[\t\p{Zs}]+$/gu, '');
}

/** `Character.isLetter` (Unicode Alphabetic). */
const isLetter = (c: string) => /\p{Alphabetic}/u.test(c);
/** `Character.isNumber` (Unicode numeric characters). */
const isNumber = (c: string) => /\p{N}/u.test(c);
/** `Character.isWhitespace` (Unicode White_Space). */
const isWhitespace = (c: string) => /\p{White_Space}/u.test(c);

/**
 * The markdown subset (§4.14.4) rendered to an `NSAttributedString` for `UITextView`: a block
 * parser mapping markdown onto Dynamic Type text styles (custom code allowed by §1.6 #4). It is
 * not a view. Colours are dynamic, so appearance changes need no re-render.
 *
 * | Markdown | Rendering |
 * |---|---|
 * | `#` / `##` / `###` (deeper renders as `###`) | `.title1` bold / `.title2` bold / `.title3` semibold, spacing before 20 / 14 / 10, heading level 1–3 |
 * | paragraphs | `.body`; a blank line separates paragraphs, a single newline is a line break |
 * | `**bold**`, `*italic*` / `_italic_`, `~~strike~~` | symbolic traits of the surrounding style, strikethrough |
 * | `` `code` `` | monospaced, scaled with `.body`, on `tertiarySystemFill` |
 * | fenced code | monospaced, `tertiarySystemFill`, 12 pt head indent, character wrapping |
 * | `-` / `*` / `1.` (2 spaces per level, 3 levels) | "•" or "1." markers with a hanging indent |
 * | `- [ ]` / `- [x]` | `square` / `checkmark.square.fill` attachments, "Not done" / "Done" |
 * | `> quote` | `.body` italic, `secondaryLabel`, 16 pt head indent |
 * | `[text](url)`, bare `https://…` | `.link` |
 * | `---` | a centred `· · ·` in `tertiaryLabel` |
 * | issue keys | `projects://issue/KEY-N`, only when `linksIssueKey` says the issue exists |
 * | images, tables, HTML, footnotes | literal text (an image's alt text links to it) |
 * | backslash escapes | before `*` `_` `` ` `` `#` `[` `]` `-` `\` |
 *
 * A Swift `URL` is its string here: the kit's `.link` attribute and `UITextItem` content carry
 * strings, so `URL(string:)` is the string itself (nil, here `null`, for an empty one).
 */
export abstract class MarkdownRenderer {
  static readonly issueLinkScheme = 'projects';

  static render(markdown: string, options: { traitCollection: UITraitCollection;
    linksIssueKey?: (key: string) => boolean }): NSAttributedString {
    const renderer = new BlockRenderer({ traits: options.traitCollection, linksIssueKey: options.linksIssueKey ?? (() => false) });
    return renderer.render(markdown);
  }

  /** `projects://issue/MOB-4`. */
  static issueURL(key: string): string | null { return `${MarkdownRenderer.issueLinkScheme}://issue/${key}`; }

  /** `projects://page/<uuid>`. */
  static pageURL(id: UUID): string | null { return `${MarkdownRenderer.issueLinkScheme}://page/${id}`; }
}

// MARK: - Blocks

class BlockRenderer {
  readonly traits: UITraitCollection;
  readonly linksIssueKey: (key: string) => boolean;
  private output = new NSMutableAttributedString();

  constructor(init: { traits: UITraitCollection; linksIssueKey: (key: string) => boolean }) {
    this.traits = init.traits;
    this.linksIssueKey = init.linksIssueKey;
  }

  private get body(): UIFont { return UIFont.preferredFont('body', this.traits); }

  render(markdown: string): NSAttributedString {
    const lines = markdown.replaceAll('\r\n', '\n').split('\n');
    let paragraph: string[] = [];
    let quote: string[] = [];
    let index = 0;

    const flushParagraph = (renderer: BlockRenderer) => {
      if (paragraph.length === 0) return;
      renderer.appendParagraph(paragraph);
      paragraph = [];
    };
    const flushQuote = (renderer: BlockRenderer) => {
      if (quote.length === 0) return;
      renderer.appendQuote(quote);
      quote = [];
    };

    // `if let` inside the else-if chain: each lookup runs only when the branches before it don't match.
    let heading: { level: number; text: string } | null;
    let item: BlockRenderer.ListItem | null;
    while (index < lines.length) {
      const line = lines[index];
      const trimmed = trimmingWhitespaces(line);
      if (trimmed.startsWith('```')) {
        flushParagraph(this); flushQuote(this);
        const code: string[] = [];
        index += 1;
        while (index < lines.length && !trimmingWhitespaces(lines[index]).startsWith('```')) {
          code.push(lines[index]);
          index += 1;
        }
        this.appendCodeBlock(code);
      } else if (trimmed.length === 0) {
        flushParagraph(this); flushQuote(this);
      } else if ((heading = BlockRenderer.heading(trimmed)) !== null) {
        flushParagraph(this); flushQuote(this);
        this.appendHeading({ level: heading.level, text: heading.text });
      } else if (trimmed === '---' || trimmed === '***' || trimmed === '___') {
        flushParagraph(this); flushQuote(this);
        this.appendRule();
      } else if (trimmed.startsWith('>')) {
        flushParagraph(this);
        quote.push(trimmingWhitespaces(trimmed.slice(1)));
      } else if ((item = BlockRenderer.listItem(line)) !== null) {
        flushParagraph(this); flushQuote(this);
        this.appendListItem(item);
      } else {
        flushQuote(this);
        paragraph.push(trimmed);
      }
      index += 1;
    }
    flushParagraph(this);
    flushQuote(this);
    return this.output;
  }

  private static heading(line: string): { level: number; text: string } | null {
    const hashes = /^#*/.exec(line)![0].length;
    if (!(hashes > 0 && line[hashes] === ' ')) return null;
    return { level: Math.min(hashes, 3), text: trimmingWhitespaces(line.slice(hashes)) };
  }

  /** `- `, `* ` or `1. `, nested by two spaces per level (three levels). */
  private static listItem(line: string): BlockRenderer.ListItem | null {
    const spaces = /^ */.exec(line)![0].length;
    const rest = line.slice(spaces);
    let marker: string;
    let text: string;
    const dot = rest.indexOf('.');
    if (rest.startsWith('- ') || rest.startsWith('* ')) {
      marker = '•';
      text = rest.slice(2);
    } else if (dot >= 0 && [...rest.slice(0, dot)].every(isNumber)
      && 0 < dot && rest.slice(dot + 1).startsWith(' ')) {
      marker = rest.slice(0, dot + 1);
      text = rest.slice(dot + 2);
    } else {
      return null;
    }
    let checked: boolean | null = null;
    if (marker === '•') {
      if (text.startsWith('[ ] ')) { checked = false; text = text.slice(4); }
      else if (text.startsWith('[x] ') || text.startsWith('[X] ')) { checked = true; text = text.slice(4); }
    }
    if (checked !== null) marker = '';
    return { level: Math.min(Math.floor(spaces / 2), 2), marker, checked, text };
  }

  // MARK: Appending

  private appendBlock(block: NSAttributedString) {
    if (this.output.length > 0) this.output.append(new NSAttributedString('\n'));
    this.output.append(block);
  }

  private style(options: { spacingBefore?: number; spacing?: number } = {}): NSMutableParagraphStyle {
    const style = new NSMutableParagraphStyle();
    style.paragraphSpacingBefore = options.spacingBefore ?? 0;
    style.paragraphSpacing = options.spacing ?? 8;
    return style;
  }

  /**
   * Lines of one paragraph keep a line break (U+2028) between them, so paragraph spacing
   * applies only between paragraphs.
   */
  private appendParagraph(lines: string[]) {
    const text = this.inline(lines.join('\u2028'), { font: this.body, color: UIColor.label });
    text.addAttribute('paragraphStyle', this.style(), { location: 0, length: text.length });
    this.appendBlock(text);
  }

  private appendHeading(options: { level: number; text: string }) {
    const { level, text } = options;
    let font: UIFont;
    let spacingBefore: number;
    switch (level) {
      case 1:
        font = BlockRenderer.font(UIFont.preferredFont('title1', this.traits), { adding: ['traitBold'] });
        spacingBefore = 20;
        break;
      case 2:
        font = BlockRenderer.font(UIFont.preferredFont('title2', this.traits), { adding: ['traitBold'] });
        spacingBefore = 14;
        break;
      default: {
        const base = UIFont.preferredFont('title3', this.traits);
        font = UIFont.systemFont(base.pointSize, 'semibold');
        spacingBefore = 10;
      }
    }
    const heading = this.inline(text, { font, color: UIColor.label });
    const range = { location: 0, length: heading.length };
    heading.addAttribute('paragraphStyle', this.style({ spacingBefore: this.output.length > 0 ? spacingBefore : 0, spacing: 4 }), range);
    heading.addAttribute('accessibilityTextHeadingLevel', level, range);
    this.appendBlock(heading);
  }

  private appendRule() {
    const paragraph = this.style();
    paragraph.alignment = 'center';
    this.appendBlock(new NSAttributedString('· · ·', {
      font: this.body, foregroundColor: UIColor.tertiaryLabel, paragraphStyle: paragraph,
    }));
  }

  private appendQuote(lines: string[]) {
    const text = this.inline(lines.join('\u2028'), { font: BlockRenderer.font(this.body, { adding: ['traitItalic'] }), color: UIColor.secondaryLabel });
    const paragraph = this.style();
    paragraph.firstLineHeadIndent = 16;
    paragraph.headIndent = 16;
    text.addAttribute('paragraphStyle', paragraph, { location: 0, length: text.length });
    this.appendBlock(text);
  }

  private appendCodeBlock(lines: string[]) {
    const font = new UIFontMetrics('body').scaledFont(UIFont.monospacedSystemFont(15, 'regular'), this.traits);
    const paragraph = this.style();
    paragraph.firstLineHeadIndent = 12;
    paragraph.headIndent = 12;
    paragraph.lineBreakMode = 'byCharWrapping';
    this.appendBlock(new NSAttributedString(lines.join('\u2028'), {
      font, foregroundColor: UIColor.label, backgroundColor: UIColor.tertiarySystemFill, paragraphStyle: paragraph,
    }));
  }

  /** A hanging indent: the marker sits at the level's indent, wrapped lines align with the text. */
  private appendListItem(item: BlockRenderer.ListItem) {
    const indent = item.level * 20;
    const markerWidth = 24;
    const line = new NSMutableAttributedString();
    const checked = item.checked;
    if (checked !== null) {
      const symbol = UIImage.systemImage(checked ? 'checkmark.square.fill' : 'square',
        UIImageSymbolConfiguration.withFont(this.body))
        .withTintColor(checked ? UIColor.systemGreen : UIColor.secondaryLabel, 'alwaysOriginal');
      const attachment = new NSTextAttachment();
      attachment.image = symbol;
      attachment.accessibilityLabel = checked ? 'Done' : 'Not done';
      line.append(new NSAttributedString({ attachment }));
    } else {
      line.append(new NSAttributedString(item.marker, { font: this.body, foregroundColor: UIColor.label }));
    }
    line.append(new NSAttributedString('\t', { font: this.body }));
    line.append(this.inline(item.text, { font: this.body, color: UIColor.label }));
    const paragraph = this.style({ spacing: 4 });
    paragraph.firstLineHeadIndent = indent;
    paragraph.headIndent = indent + markerWidth;
    paragraph.tabStops = [new NSTextTab('natural', indent + markerWidth)];
    line.addAttribute('paragraphStyle', paragraph, { location: 0, length: line.length });
    this.appendBlock(line);
  }

  // MARK: Inline

  private static font(font: UIFont, options: { adding: UIFontDescriptorSymbolicTrait[] }): UIFont {
    const descriptor = font.fontDescriptor.withSymbolicTraits([...font.fontDescriptor.symbolicTraits, ...options.adding]);
    if (!descriptor) return font;
    return UIFont.fontWithDescriptor(descriptor, font.pointSize);
  }

  private static readonly escapable = new Set(['*', '_', '`', '#', '[', ']', '-', '\\']);

  /** Inline spans: escapes, code, bold, italic, strikethrough, links, images, bare URLs and issue keys. */
  private inline(text: string, options: { font: UIFont; color: UIColor; strikethrough?: boolean }): NSMutableAttributedString {
    const { font, color } = options;
    const strikethrough = options.strikethrough ?? false;
    const result = new NSMutableAttributedString();
    let plain = '';
    const chars = [...text];
    let i = 0;

    const attributes = (font: UIFont): NSAttributes => {
      const attributes: NSAttributes = { font, foregroundColor: color };
      if (strikethrough) attributes.strikethroughStyle = true;
      return attributes;
    };
    const flush = () => {
      if (plain.length === 0) return;
      result.append(this.linkingIssueKeys(plain, { attributes: attributes(font) }));
      plain = '';
    };
    const find = (token: string, options: { from: number }): number | null => {
      const tokenChars = [...token];
      let j = options.from;
      while (j + tokenChars.length <= chars.length) {
        if (chars[j] === '\\') { j += 2; continue; }
        if (chars.slice(j, j + tokenChars.length).join('') === tokenChars.join('')) return j;
        j += 1;
      }
      return null;
    };
    const isWordCharacter = (index: number): boolean =>
      index >= 0 && index < chars.length && (isLetter(chars[index]) || isNumber(chars[index]));

    // `if let` inside the else-if chain: each lookup runs only when the branches before it don't match.
    let end: number | null;
    let link: BlockRenderer.Link | null;
    while (i < chars.length) {
      const c = chars[i];
      const rest = chars.slice(i).join('');
      if (c === '\\' && i + 1 < chars.length && BlockRenderer.escapable.has(chars[i + 1])) {
        plain += chars[i + 1];
        i += 2;
      } else if (c === '`' && (end = find('`', { from: i + 1 })) !== null && end > i + 1) {
        flush();
        const code = chars.slice(i + 1, end).join('');
        const codeFont = new UIFontMetrics('body').scaledFont(
          UIFont.monospacedSystemFont(15 * font.pointSize / this.body.pointSize, 'regular'), this.traits);
        const codeAttributes = attributes(codeFont);
        codeAttributes.backgroundColor = UIColor.tertiarySystemFill;
        result.append(new NSAttributedString(code, codeAttributes));
        i = end + 1;
      } else if (rest.startsWith('**') && (end = find('**', { from: i + 2 })) !== null && end > i + 2) {
        flush();
        result.append(this.inline(chars.slice(i + 2, end).join(''), { font: BlockRenderer.font(font, { adding: ['traitBold'] }), color, strikethrough }));
        i = end + 2;
      } else if (rest.startsWith('~~') && (end = find('~~', { from: i + 2 })) !== null && end > i + 2) {
        flush();
        result.append(this.inline(chars.slice(i + 2, end).join(''), { font, color, strikethrough: true }));
        i = end + 2;
      } else if (c === '*' && (end = find('*', { from: i + 1 })) !== null && end > i + 1) {
        flush();
        result.append(this.inline(chars.slice(i + 1, end).join(''), { font: BlockRenderer.font(font, { adding: ['traitItalic'] }), color, strikethrough }));
        i = end + 1;
      } else if (c === '_' && !isWordCharacter(i - 1) && (end = find('_', { from: i + 1 })) !== null && end > i + 1 && !isWordCharacter(end + 1)) {
        flush();
        result.append(this.inline(chars.slice(i + 1, end).join(''), { font: BlockRenderer.font(font, { adding: ['traitItalic'] }), color, strikethrough }));
        i = end + 1;
      } else if ((link = BlockRenderer.link(chars, { at: i })) !== null) {
        flush();
        const linkAttributes = attributes(font);
        linkAttributes.link = link.url ?? undefined;
        const label = link.isImage ? link.text : link.text;
        result.append(new NSAttributedString(label, linkAttributes));
        i = link.end;
      } else if ((rest.startsWith('https://') || rest.startsWith('http://')) && !isWordCharacter(i - 1)) {
        flush();
        let end = i;
        while (end < chars.length && !isWhitespace(chars[end])) end += 1;
        // Trailing punctuation isn't part of the URL.
        while (end > i && '.,;:!?)'.includes(chars[end - 1])) end -= 1;
        const urlString = chars.slice(i, end).join('');
        const linkAttributes = attributes(font);
        linkAttributes.link = urlString;
        result.append(new NSAttributedString(urlString, linkAttributes));
        i = end;
      } else {
        plain += c;
        i += 1;
      }
    }
    flush();
    return result;
  }

  /** `[text](url)` or `![alt](url)` starting at `index`. */
  private static link(chars: string[], options: { at: number }): BlockRenderer.Link | null {
    const index = options.at;
    let start = index;
    const isImage = chars[index] === '!';
    if (isImage) start += 1;
    if (!(start < chars.length && chars[start] === '[')) return null;
    const close = chars.indexOf(']', start + 1);
    if (close < 0 || !(close + 1 < chars.length) || chars[close + 1] !== '(') return null;
    const paren = chars.indexOf(')', close + 2);
    if (paren < 0) return null;
    const text = chars.slice(start + 1, close).join('');
    const url = trimmingWhitespaces(chars.slice(close + 2, paren).join('')) || null;
    return { text, url, isImage, end: paren + 1 };
  }

  private static readonly issueKeyPattern = /\b[A-Z][A-Z0-9]{1,4}-\d+\b/g;

  /** Issue keys become `projects://issue/KEY-N` links, only for issues that exist in active projects. */
  private linkingIssueKeys(text: string, options: { attributes: NSAttributes }): NSAttributedString {
    const result = new NSMutableAttributedString(text, options.attributes);
    for (const match of text.matchAll(BlockRenderer.issueKeyPattern)) {
      // The match's range is in UTF-16 units, as an NSRange is, so it needs no conversion.
      const range = { location: match.index, length: match[0].length };
      const key = match[0];
      const url = this.linksIssueKey(key) ? MarkdownRenderer.issueURL(key) : null;
      if (url) {
        result.addAttribute('link', url, range);
      }
    }
    return result;
  }
}

declare namespace BlockRenderer {
  interface ListItem {
    level: number;
    marker: string;
    checked: boolean | null;
    text: string;
  }
  /** `link(in:at:)`'s result: `(text, url, isImage, end)`. */
  interface Link {
    text: string;
    url: string | null;
    isImage: boolean;
    end: number;
  }
}
