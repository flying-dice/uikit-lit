import type { Meta, StoryObj } from '@storybook/web-components-vite';
import { html } from 'lit';
import { UIBarButtonItemGroup } from '../../src/foundation/bar-button-item-group.js';
import { UIBarButtonItem } from '../../src/components/molecules/bar-button-item.js';
import { menu, action } from '../../src/foundation/menu.js';
import { UITextInputAssistantItem } from '../../src/foundation/input-assistant.js';
import { UISpringLoadedInteraction, UIMultipleSelectionInteraction } from '../../src/foundation/spring-loading.js';
import { UIFindInteraction, UIFindSession, UIPlainTextSearching } from '../../src/foundation/find-interaction.js';

/** Navigation extras: UIKit-named APIs; the formatting bar and find navigator also have visuals measured against UIKit probe fixtures. */
const meta: Meta = { title: 'Components/Navigation extras', tags: ['autodocs'] };
export default meta;

const out = (text: string) => html`<pre style="font:12px ui-monospace,monospace;margin:0;white-space:pre-wrap">${text}</pre>`;
const docs = (story: string) => ({ docs: { description: { story } } });

export const TitleMenuAndRename: StoryObj = {
  name: 'Title menu and rename (UINavigationItem)',
  parameters: docs(`titleMenuProvider turns the title into a menu; a renameDelegate adds the system Rename action. Usage:

\`\`\`ts
const item = viewController.navigationItem;
item.renameDelegate = { didEndRenaming: (text) => save(text) };
item.titleMenuProvider = (suggested) => new UIMenu({ children: [...suggested, duplicateAction] });
item.rename();
\`\`\``),
  render: () => {
    // Live: tap the title for its menu (suggested Rename plus Duplicate); Rename edits the title in place.
    const nav = document.createElement('ui-navigation-controller');
    const vc = document.createElement('ui-view-controller') as import('uikit-lit').UIViewController;
    vc.title = 'Trip plan';
    vc.viewBackgroundColor = 'systemBackground';
    const item = vc.navigationItem;
    item.largeTitleDisplayMode = 'never';
    item.renameDelegate = {};
    item.titleMenuProvider = (suggested: any[]) => menu({ children: [...suggested, action({ title: 'Duplicate', image: 'plus.square.on.square' })] });
    nav.append(vc);
    return nav;
  },
};

export const BarButtonItemGroups: StoryObj = {
  name: 'Bar button item groups (UIBarButtonItemGroup)',
  parameters: docs(`Centre-item groups collapse to their representativeItem, last group first, when the bar is narrow. Usage:

\`\`\`ts
const fmt = UIBarButtonItemGroup.movableGroup('format', representative, [bold, italic]);
viewController.navigationItem.style = 'editor';
viewController.navigationItem.centerItemGroups = [UIBarButtonItemGroup.fixedGroup([undo, redo]), fmt];
\`\`\``),
  render: () => {
    // Live: an editor-style bar with a fixed centre group and an optional group that collapses to its representative item when narrow
    // (switch the device to an iPhone to see it collapse).
    const nav = document.createElement('ui-navigation-controller');
    const vc = document.createElement('ui-view-controller') as import('uikit-lit').UIViewController;
    vc.title = 'Document';
    vc.viewBackgroundColor = 'systemBackground';
    const bar = (image: string) => new UIBarButtonItem({ image });
    const item = vc.navigationItem;
    item.largeTitleDisplayMode = 'never';
    item.style = 'editor';
    item.centerItemGroups = [
      UIBarButtonItemGroup.fixedGroup([bar('bold'), bar('italic'), bar('underline')]),
      UIBarButtonItemGroup.optionalGroup('attach', [bar('paperclip'), bar('camera')], true, bar('plus')),
    ];
    item.trailingItemGroups = [UIBarButtonItemGroup.fixedGroup([new UIBarButtonItem({ systemItem: 'done' })])];
    nav.append(vc);
    return nav;
  },
};

export const FormattingBar: StoryObj = {
  name: 'Formatting bar (inputAccessoryView, UITextInputAssistantItem)',
  parameters: docs(`<ui-input-accessory-bar> is an inputAccessoryView: a toolbar docked at the window's bottom edge while its responder is first responder (the kit has no functional keyboard, so it rests where UIKit's hardware-keyboard layout puts it). Measured against UIKit's input-accessory-bar fixture. The assistant item (UITextInputAssistantItem) models the shortcut groups. Usage:

\`\`\`ts
const accessory = new UIResponderInputAccessory();
accessory.isFirstResponder = true;
const bar = document.createElement('ui-input-accessory-bar');
bar.responder = accessory;           // shown while first responder
bar.append(boldItem, italicItem, underlineItem, flexibleSpace, doneItem);   // <ui-bar-button-item>s
accessory.inputAssistantItem.leadingBarButtonGroups = [UIBarButtonItemGroup.fixedGroup([bold, italic])];
\`\`\``),
  render: () => {
    const a = new UITextInputAssistantItem(); a.shortcutWidth = 100;
    a.leadingBarButtonGroups = [UIBarButtonItemGroup.fixedGroup([{ width: 100 }])];
    return html`<div style="position:relative;width:402px;height:220px;background:var(--ui-color-system-background);overflow:hidden;border:1px solid #8884">
      <ui-text-view editable="false" font="body" text="Formatting bar over a text view." style="position:absolute;inset:0"></ui-text-view>
      <ui-input-accessory-bar>
        <ui-bar-button-item image="bold"></ui-bar-button-item><ui-bar-button-item image="italic"></ui-bar-button-item><ui-bar-button-item image="underline"></ui-bar-button-item>
        <ui-bar-button-item system-item="flexibleSpace"></ui-bar-button-item><ui-bar-button-item title="Done" item-style="done"></ui-bar-button-item>
      </ui-input-accessory-bar></div>${out(`assistant: 250 pt shortcutsHidden = ${a.layout(250).shortcutsHidden}; 150 pt = ${a.layout(150).shortcutsHidden}`)}`;
  },
};

export const SpringLoadingAndMultiSelect: StoryObj = {
  name: 'Spring loading and multiple-selection pan',
  parameters: docs(`UISpringLoadedInteraction activates a target after a hover delay; UIMultipleSelectionInteraction selects the range a pan covers. Usage:

\`\`\`ts
const spring = new UISpringLoadedInteraction({ handler: (_i, ctx) => open(ctx.target) });
spring.dragHover(cell);   // dragExit() to cancel
const pan = new UIMultipleSelectionInteraction();
pan.begin(2); pan.move(5); pan.end();   // [2, 3, 4, 5]

// On a collection view: a drag held over a cell activates it; shift-drag (or two touches) runs the selection pan
collectionView.springLoadedInteraction = new UISpringLoadedInteraction({ handler: (_i, ctx) => open(ctx.target) });
collectionView.delegate = { shouldBeginMultipleSelectionInteractionAt: () => true, didBeginMultipleSelectionInteractionAt: (cv) => cv.setEditing(true) };
\`\`\``),
  render: () => {
    const pan = new UIMultipleSelectionInteraction(); pan.begin(2); pan.move(5);
    const spring = new UISpringLoadedInteraction({ handler: () => {} }); spring.dragHover('cell');
    const state = spring.state; spring.dragExit();
    return out(`spring after hover: ${state}\npan selection: ${pan.end().join(', ')}`);
  },
};

export const FindInteraction: StoryObj<{ query: string; replace: boolean }> = {
  name: 'Find (UIFindInteraction)',
  args: { query: 'fox', replace: false },
  argTypes: { query: { control: 'text' }, replace: { control: 'boolean' } },
  parameters: docs(`UIFindInteraction presents the find navigator: <ui-find-bar> (Done, search field with "n of m", previous / next, and with replace a Replace row) and <ui-find-highlights>, which dims the text view's page and lifts each result into a pill behind a transparent <ui-text-view>. Measured against UIKit's find-navigator fixtures. Usage:

\`\`\`ts
const find = new UIFindInteraction({ makeSession: () => new UIFindSession(new UIPlainTextSearching(text)) });
find.presentFindNavigator(false);          // showingReplace
find.session!.performSearch('fox'); find.findNext();
bar.interaction = find;                    // <ui-find-bar>: typing searches, chevrons step, Done dismisses
highlights.textView = textView; highlights.session = find.session;   // <ui-find-highlights>
\`\`\``),
  render: (a) => {
    const text = 'The quick brown fox jumps over the lazy dog. The fox returns, and the dog sleeps. A fox is a fox.';
    const find = new UIFindInteraction({ makeSession: () => new UIFindSession(new UIPlainTextSearching(text)) });
    find.presentFindNavigator(a.replace); find.session!.performSearch(a.query);
    const box = document.createElement('div');
    box.style.cssText = 'position:relative;width:402px;height:' + (a.replace ? 300 : 250) + 'px;overflow:hidden;border:1px solid #8884';
    const tv = document.createElement('ui-text-view') as any; tv.setAttribute('editable', 'false'); tv.setAttribute('font', 'body'); tv.text = text;
    tv.style.cssText = 'position:absolute;inset:0;background:transparent;z-index:1';
    const hl = document.createElement('ui-find-highlights') as any, bar = document.createElement('ui-find-bar') as any;
    box.append(hl, tv, bar);
    hl.textView = tv; hl.session = find.session; bar.interaction = find; bar.showsReplace = a.replace;
    return box;
  },
};
