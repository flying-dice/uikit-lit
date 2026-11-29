import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  NSTextAttachment, UIColor, UIFont, UITraitCollection,
  type NSAttributedString, type NSAttributes, type NSParagraphStyle, type UIFontDescriptorSymbolicTrait,
} from 'uikit-lit';
import { MarkdownRenderer } from '../Sources/Shared/MarkdownRenderer.js';

/** The §4.14.4 table, row by row. */
const traits = new UITraitCollection({ preferredContentSizeCategory: 'large' });

function render(markdown: string, issues: Set<string> = new Set()): NSAttributedString {
  return MarkdownRenderer.render(markdown, { traitCollection: traits, linksIssueKey: (key) => issues.has(key) });
}

function attribute<K extends keyof NSAttributes>(key: K, options: { of: string; in: NSAttributedString }): NonNullable<NSAttributes[K]> | null {
  const { of: text, in: string } = options;
  const location = string.string.indexOf(text);
  if (location === -1) return null;
  return string.attribute(key, location) ?? null;
}

function font(text: string, options: { in: NSAttributedString }): UIFont | null {
  const value = attribute('font', { of: text, in: options.in });
  return value instanceof UIFont ? value : null;
}

function paragraph(text: string, options: { in: NSAttributedString }): NSParagraphStyle | null {
  return attribute('paragraphStyle', { of: text, in: options.in });
}

function hasTrait(trait: UIFontDescriptorSymbolicTrait, text: string, options: { in: NSAttributedString }): boolean {
  return font(text, options)?.fontDescriptor.symbolicTraits.includes(trait) ?? false;
}

// MARK: - Headings

test('headings use title styles and heading levels', () => {
  const result = render('# One\n## Two\n### Three\n#### Four');
  const title1 = UIFont.preferredFont('title1', traits);
  const title3 = UIFont.preferredFont('title3', traits);
  assert.equal(font('One', { in: result })?.pointSize, title1.pointSize);
  assert.ok(hasTrait('traitBold', 'One', { in: result }));
  assert.ok(hasTrait('traitBold', 'Two', { in: result }));
  assert.equal(font('Three', { in: result })?.pointSize, title3.pointSize);
  assert.equal(attribute('accessibilityTextHeadingLevel', { of: 'One', in: result }), 1);
  assert.equal(attribute('accessibilityTextHeadingLevel', { of: 'Two', in: result }), 2);
  assert.equal(attribute('accessibilityTextHeadingLevel', { of: 'Four', in: result }), 3, 'deeper levels render as ###');
  assert.equal(paragraph('Two', { in: result })?.paragraphSpacingBefore, 14);
  assert.equal(paragraph('Three', { in: result })?.paragraphSpacingBefore, 10);
  assert.ok(!result.string.includes('#'));
});

// MARK: - Paragraphs

test('single newline is a line break and blank line a paragraph', () => {
  const result = render('First line\nsecond line\n\nNew paragraph');
  assert.equal(result.string, 'First line\u2028second line\nNew paragraph');
  assert.equal(font('First', { in: result })?.pointSize, UIFont.preferredFont('body', traits).pointSize);
});

// MARK: - Inline styles

test('bold italic and strikethrough', () => {
  const result = render('A **bold** and *star* and _under_ and ~~gone~~ word, snake_case_name stays');
  assert.ok(hasTrait('traitBold', 'bold', { in: result }));
  assert.ok(hasTrait('traitItalic', 'star', { in: result }));
  assert.ok(hasTrait('traitItalic', 'under', { in: result }));
  assert.equal(attribute('strikethroughStyle', { of: 'gone', in: result }), true);
  assert.ok(result.string.includes('snake_case_name'), "underscores inside words aren't emphasis");
  assert.ok(!result.string.includes('**'));
});

test('code span is monospaced on a fill', () => {
  const result = render('Use `MeasurementFormatter` here');
  const codeFont = font('MeasurementFormatter', { in: result });
  assert.ok(codeFont?.fontDescriptor.symbolicTraits.includes('traitMonoSpace') ?? false);
  assert.deepEqual(attribute('backgroundColor', { of: 'MeasurementFormatter', in: result }), UIColor.tertiarySystemFill);
});

test('fenced code block', () => {
  const result = render('Before\n```\nlet a = 1\nlet b = 2\n```\nAfter');
  assert.ok(result.string.includes('let a = 1\u2028let b = 2'));
  assert.deepEqual(attribute('backgroundColor', { of: 'let b', in: result }), UIColor.tertiarySystemFill);
  assert.equal(paragraph('let a', { in: result })?.headIndent, 12);
  assert.equal(paragraph('let a', { in: result })?.lineBreakMode, 'byCharWrapping');
  assert.ok(font('let a', { in: result })?.fontDescriptor.symbolicTraits.includes('traitMonoSpace') ?? false);
});

// MARK: - Lists

test('lists use markers with a hanging indent', () => {
  const result = render('- One\n  - Nested\n    - Deeper\n1. First\n2. Second');
  assert.ok(result.string.includes('•\tOne'));
  assert.ok(result.string.includes('1.\tFirst'));
  const top = paragraph('One', { in: result })!;
  const nested = paragraph('Nested', { in: result })!;
  const deeper = paragraph('Deeper', { in: result })!;
  assert.ok(top.headIndent > top.firstLineHeadIndent, 'hanging indent');
  assert.ok(nested.firstLineHeadIndent > top.firstLineHeadIndent);
  assert.ok(deeper.firstLineHeadIndent > nested.firstLineHeadIndent);
  assert.equal(top.tabStops[0]?.location, top.headIndent);
});

test('checklists use symbol attachments with labels', () => {
  const result = render('- [ ] Reproduce on iPhone SE\n- [x] Use a background URLSession');
  const labels: string[] = [];
  result.enumerateAttribute('attachment', { location: 0, length: result.length }, (value) => {
    if (value instanceof NSTextAttachment && value.accessibilityLabel) labels.push(value.accessibilityLabel);
  });
  assert.deepEqual(labels, ['Not done', 'Done']);
  assert.ok(!result.string.includes('[ ]'));
  assert.ok(!result.string.includes('[x]'));
});

// MARK: - Quotes, links, rules

test('quote is italic secondary and indented', () => {
  const result = render('> Keep the download UI out of onboarding.');
  assert.ok(hasTrait('traitItalic', 'Keep', { in: result }));
  assert.deepEqual(attribute('foregroundColor', { of: 'Keep', in: result }), UIColor.secondaryLabel);
  assert.equal(paragraph('Keep', { in: result })?.headIndent, 16);
  assert.ok(!result.string.startsWith('>'));
});

test('links and bare URLs', () => {
  const result = render('See [the docs](https://example.com/docs) or https://apple.com.');
  assert.equal(attribute('link', { of: 'the docs', in: result }), 'https://example.com/docs');
  assert.equal(attribute('link', { of: 'https://apple.com', in: result }), 'https://apple.com');
  assert.ok(result.string.endsWith('https://apple.com.'), 'trailing punctuation stays text');
});

test('rule is a centred dot row', () => {
  const result = render('Above\n\n---\n\nBelow');
  assert.ok(result.string.includes('· · ·'));
  assert.equal(paragraph('· · ·', { in: result })?.alignment, 'center');
  assert.deepEqual(attribute('foregroundColor', { of: '· · ·', in: result }), UIColor.tertiaryLabel);
});

// MARK: - Issue keys

test('issue keys link only when the issue exists', () => {
  const result = render('Blocked by MOB-3, not by XYZ-9.', new Set(['MOB-3']));
  assert.equal(attribute('link', { of: 'MOB-3', in: result }), 'projects://issue/MOB-3');
  assert.equal(attribute('link', { of: 'XYZ-9', in: result }), null);
});

test('issue keys inside code are not links', () => {
  const result = render('`MOB-3` stays code', new Set(['MOB-3']));
  assert.equal(attribute('link', { of: 'MOB-3', in: result }), null);
});

// MARK: - Literal fallbacks and escapes

test('images show alt text as a link and tables stay literal', () => {
  const result = render('![Trail map](https://example.com/map.png)\n\n| a | b |\n|---|---|');
  assert.equal(attribute('link', { of: 'Trail map', in: result }), 'https://example.com/map.png');
  assert.ok(result.string.includes('| a | b |'));
});

test('backslash escapes', () => {
  const result = render('\\*not italic\\* and \\# and \\[x\\] and \\\\ and \\_ and \\-');
  assert.equal(result.string, '*not italic* and # and [x] and \\ and _ and -');
  assert.ok(!hasTrait('traitItalic', 'not italic', { in: result }));
});

test('seed page renders without markup', () => {
  const body = `## Goal
Hikers can open a saved trail's map with no signal, so they can keep
navigating when coverage drops.

## Approach
- Download tiles per trail from the bundled style; MOB-4 tracks the work.
- Cap storage at 500 MB; oldest trails are evicted first.

### Open questions
- [ ] Pre-fetch neighbouring trails?
- [x] Use a background URLSession

> Keep the download UI out of onboarding.`;
  const result = render(body, new Set(['MOB-4']));
  assert.ok(!result.string.includes('##'));
  assert.ok(!result.string.includes('- '));
  assert.equal(attribute('link', { of: 'MOB-4', in: result }), 'projects://issue/MOB-4');
});
