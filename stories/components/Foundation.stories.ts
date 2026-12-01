import type { Meta, StoryObj } from '@storybook/web-components-vite';
import { html } from 'lit';
import { ref } from 'lit/directives/ref.js';
import {
  UIKeyCommand, UndoManager, UIColor, UIFont, NSMutableAttributedString, UIGraphicsImageRenderer, UIGraphicsImageRendererFormat,
  UIImageAsset, UIBezierPath, UIAccessibility, UIAccessibilityCustomAction, applyAccessibility, UITraitCollection,
  NSLayoutConstraint, UIView, UILabel,
} from 'uikit-lit';
import { screen } from '../support/device';

/** Foundation APIs: key commands, undo, traits, colours, fonts, drawing, accessibility and attributed text. */
const meta: Meta = { title: 'Foundation', tags: ['autodocs'] };
export default meta;

const doc = (story: string) => ({ docs: { description: { story } } });
const out = (text = '') => html`<ui-label font="footnote" text-color="secondaryLabel" number-of-lines="0" text=${text}></ui-label>`;

export const KeyCommands: StoryObj = {
  name: 'UIKeyCommand and discoverability',
  parameters: doc(`A hardware-keyboard shortcut. Hold ⌘ in a window to see the commands with a discoverabilityTitle. Usage:

\`\`\`ts
class IssueList extends UIViewController {
  override get keyCommands() {
    return [
      new UIKeyCommand({ title: 'New Issue', input: 'n', modifierFlags: ['command'], action: () => this.newIssue() }),
      new UIKeyCommand({ input: UIKeyCommand.inputEscape, discoverabilityTitle: '', action: () => this.dismiss() }),
    ];
  }
}
\`\`\``),
  render: () => {
    const commands = [
      new UIKeyCommand({ title: 'New Issue', input: 'n', modifierFlags: ['command'], action: () => log('New Issue') }),
      new UIKeyCommand({ title: 'Move Up', input: UIKeyCommand.inputUpArrow, modifierFlags: ['alternate', 'command'], action: () => log('Move Up') }),
    ];
    let label: HTMLElement | null = null;
    const log = (s: string) => { if (label) (label as unknown as { text: string }).text = `Fired: ${s}`; };
    const onKey = (e: KeyboardEvent) => commands.find((c) => c.isEnabled && c.matches(e))?.action(commands[0]);
    return screen('Key commands', html`<div ${ref((el) => { if (el) (el as HTMLElement).ownerDocument.addEventListener('keydown', onKey, { once: false }); })}></div>
      ${commands.map((c) => out(`${c.title}: ${c.shortcutDisplay}`))}
      <ui-label ${ref((el) => (label = (el as HTMLElement) ?? null))} text="Press ⌘N or ⌥⌘↑"></ui-label>`);
  },
};

export const Undo: StoryObj = {
  name: 'UndoManager (⌘Z / ⇧⌘Z)',
  parameters: doc(`Registers inverse operations; handlers registered while undoing become the redo stack. Usage:

\`\`\`ts
const undo = new UndoManager();
function rename(to: string) {
  const old = name; name = to;
  undo.registerUndo(null, () => rename(old));
  undo.setActionName('Rename');
}
undo.undo(); undo.redo();
// inside a view or controller: this.undoManager (the window's)
\`\`\``),
  render: () => {
    const undo = new UndoManager();
    let value = 'Draft';
    let label: any;
    const show = () => { if (label) label.text = `Value: ${value}. ${undo.undoMenuItemTitle} / ${undo.redoMenuItemTitle}`; };
    const rename = (to: string) => { const old = value; value = to; undo.registerUndo(null, () => rename(old)); undo.setActionName('Rename'); show(); };
    undo.addEventListener('change', show);
    return screen('Undo', html`<ui-label ${ref((el) => { label = el; show(); })}></ui-label>
      <ui-button title="Rename to “Final”" @click=${() => rename('Final')}></ui-button>
      <ui-button title="Undo" @click=${() => undo.undo()}></ui-button>
      <ui-button title="Redo" @click=${() => undo.redo()}></ui-button>`);
  },
};

export const TraitChanges: StoryObj = {
  name: 'registerForTraitChanges(_:handler:)',
  parameters: doc(`Calls the handler when a named trait changes (flip the Appearance toolbar control). Usage:

\`\`\`ts
const token = view.registerForTraitChanges(['userInterfaceStyle'], (view, previous) => view.rebuild());
view.unregisterForTraitChanges(token);
\`\`\``),
  render: () => screen('Trait changes', html`<ui-label text="Waiting for a change" ${ref((el) => {
    const v = el as (UIView & { text: string }) | undefined;
    if (!v || (v as any).__reg) return;
    let n = 0;
    (v as any).__reg = v.registerForTraitChanges(['userInterfaceStyle'], (view, prev) => { view.text = `Changed ${++n}x, was ${prev.userInterfaceStyle}, now ${view.traitCollection.userInterfaceStyle}`; });
  })}></ui-label>`),
};

export const Colours: StoryObj = {
  name: 'Semantic and system colours',
  parameters: doc(`Dynamic UIColors resolve per appearance; \`cssValue\` stays live. Usage:

\`\`\`ts
label.textColor = UIColor.secondaryLabel;
view.backgroundColor = UIColor.systemBlue.withAlphaComponent(0.15);
UIColor.systemRed.resolvedColor(new UITraitCollection({ userInterfaceStyle: 'dark' }));
\`\`\``),
  render: () => screen('Colours', html`${(['label', 'secondaryLabel', 'tertiaryLabel', 'systemBlue', 'systemRed', 'systemGreen'] as const).map((n) =>
    html`<ui-label text=${n} text-color=${n}></ui-label>`)}`),
};

export const Fonts: StoryObj = {
  name: 'UIFont: preferredFont, monospaced digits',
  parameters: doc(`Text styles at the default size, system fonts and tabular figures. Usage:

\`\`\`ts
label.font = UIFont.preferredFont('headline');
label.font = UIFont.monospacedDigitSystemFont(17, 'regular');   // or font.withMonospacedDigits()
label.font = UIFont.systemFont(20, 'semibold').withDesign('rounded');
\`\`\``),
  render: () => screen('Fonts', html`
    <ui-label text="Headline" font="headline"></ui-label>
    <ui-label text="0123456789 (proportional)" font="body"></ui-label>
    <ui-label text="0123456789 (monospaced digits)" .font=${UIFont.monospacedDigitSystemFont(17, 'regular')}></ui-label>
    <ui-label text="Rounded semibold" .font=${UIFont.systemFont(20, 'semibold').withDesign('rounded')}></ui-label>`),
};

const dot = (traits: UITraitCollection) => new UIGraphicsImageRenderer({ size: { width: 44, height: 44 }, format: new UIGraphicsImageRendererFormat(traits) }).image(() => {
  UIColor.systemBlue.setFill();
  new UIBezierPath({ roundedRect: { origin: { x: 0, y: 0 }, size: { width: 44, height: 44 } }, cornerRadius: 12 }).fill();
  UIColor.systemBackground.setFill();
  new UIBezierPath({ ovalIn: { origin: { x: 12, y: 12 }, size: { width: 20, height: 20 } } }).fill();
});

export const Drawing: StoryObj = {
  name: 'UIGraphicsImageRenderer and UIImageAsset',
  parameters: doc(`Records drawing as an SVG image; colours resolve against the format's traits. A UIImageAsset holds per-appearance variants. Usage:

\`\`\`ts
const image = new UIGraphicsImageRenderer({ size: { width: 44, height: 44 } }).image(() => {
  UIColor.systemBlue.setFill();
  new UIBezierPath({ ovalIn: rect }).fill();
});
const asset = new UIImageAsset();
asset.register(lightImage, { userInterfaceStyle: 'light' });
asset.register(darkImage, { userInterfaceStyle: 'dark' });
imageView.image = asset.image(imageView.traitCollection);
\`\`\``),
  render: () => {
    const asset = new UIImageAsset();
    asset.register(dot(new UITraitCollection({ userInterfaceStyle: 'light' })), { userInterfaceStyle: 'light' });
    asset.register(dot(new UITraitCollection({ userInterfaceStyle: 'dark' })), { userInterfaceStyle: 'dark' });
    return screen('Drawing', html`<ui-image-view .image=${asset.image()}></ui-image-view>`);
  },
};

export const Accessibility: StoryObj = {
  name: 'Accessibility API (label, value, traits, custom actions)',
  parameters: doc(`UIAccessibility properties map to ARIA. Usage:

\`\`\`ts
card.isAccessibilityElement = true;
card.accessibilityLabel = 'MOB-12, Fix login crash';
card.accessibilityValue = 'High priority';
card.accessibilityTraits = ['button'];
card.accessibilityCustomActions = [new UIAccessibilityCustomAction('Move to In Progress', () => true)];
UIAccessibility.post('announcement', 'Moved to In Progress');
\`\`\``),
  render: () => screen('Accessibility', html`<ui-label text="MOB-12, Fix login crash" ${ref((el) => {
    if (!el) return;
    applyAccessibility(el as HTMLElement, {
      isAccessibilityElement: true, accessibilityLabel: 'MOB-12', accessibilityValue: 'High priority', accessibilityHint: 'Opens the issue',
      accessibilityTraits: ['button'], accessibilityCustomActions: [new UIAccessibilityCustomAction('Move', () => true)],
    });
  })}></ui-label>
  <ui-button title="Announce" @click=${() => UIAccessibility.post('announcement', 'Moved to In Progress')}></ui-button>`),
};

export const AttributedText: StoryObj = {
  name: 'NSAttributedString (markdown-style text)',
  parameters: doc(`Styled runs with fonts, colours, links, underline and paragraph styles. Usage:

\`\`\`ts
const s = new NSMutableAttributedString('Fix ', { font: 'body' });
s.append('login crash', { font: 'body.emphasized', foregroundColor: UIColor.systemRed });
s.append(' (details)', { link: 'https://example.com', underlineStyle: true });
label.attributedText = s;
\`\`\``),
  render: () => {
    const s = new NSMutableAttributedString('Fix ', { font: 'body' });
    s.append('login crash', { font: 'body.emphasized', foregroundColor: UIColor.systemRed });
    s.append(' (details)', { link: 'https://example.com', underlineStyle: true });
    return screen('Attributed text', html`<ui-label number-of-lines="0" .attributedText=${s}></ui-label>`);
  },
};

export const KeyboardSkeleton: StoryObj = {
  name: 'UIKeyboardLayoutGuide and the keyboard skeleton',
  parameters: doc(`While a text field is first responder the window reserves UIKit's keyboard height (336 pt on iPhone 16 Pro) and draws a non-interactive skeleton; \`keyboardLayoutGuide\` and insets follow. Usage:

\`\`\`ts
const field = document.createElement('ui-text-field');
field.becomeFirstResponder();                        // the window now reserves the keyboard's height
view.keyboardLayoutGuide.topAnchor                   // constrain content above the keyboard
window.keyboardHeight                                // 336 on iPhone 16 Pro portrait
\`\`\``),
  render: () => screen('Keyboard', html`<ui-text-field placeholder="Tap to show the keyboard skeleton"></ui-text-field>`),
};

export const AutoLayout: StoryObj = {
  name: 'Auto Layout (NSLayoutConstraint.activate)',
  parameters: doc(`Layout anchors, layout guides, priorities and intrinsic content size, solved per layout host. Usage:

\`\`\`ts
const card = new UIView();
const title = new UILabel();
title.text = 'Pinned to the margins';
title.translatesAutoresizingMaskIntoConstraints = false;
card.addSubview(title);
const margins = card.layoutMarginsGuide;
NSLayoutConstraint.activate([
  title.leadingAnchor.constraint({ equalTo: margins.leadingAnchor }),
  title.trailingAnchor.constraint({ equalTo: margins.trailingAnchor }),
  title.topAnchor.constraint({ equalTo: margins.topAnchor }),
  title.bottomAnchor.constraint({ equalTo: margins.bottomAnchor }),
  card.heightAnchor.constraint({ greaterThanOrEqualToConstant: 88 }),
]);
\`\`\``),
  render: () => {
    const card = new UIView();
    card.backgroundColor = UIColor.secondarySystemBackground;
    card.layer.cornerRadius = 12;
    const title = new UILabel();
    title.text = 'Pinned to the margins, in a card at least 88 pt tall';
    title.numberOfLines = 0;
    title.translatesAutoresizingMaskIntoConstraints = false;
    card.addSubview(title);
    const margins = card.layoutMarginsGuide;
    NSLayoutConstraint.activate([
      title.leadingAnchor.constraint({ equalTo: margins.leadingAnchor }),
      title.trailingAnchor.constraint({ equalTo: margins.trailingAnchor }),
      title.topAnchor.constraint({ equalTo: margins.topAnchor }),
      title.bottomAnchor.constraint({ equalTo: margins.bottomAnchor }),
      card.heightAnchor.constraint({ greaterThanOrEqualToConstant: 88 }),
    ]);
    return screen('Auto Layout', html`${card}`);
  },
};
