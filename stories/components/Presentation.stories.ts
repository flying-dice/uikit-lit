import type { Meta, StoryObj } from '@storybook/web-components-vite';
import { html, nothing } from 'lit';
import { screen } from '../support/device';

/** Presented UI: alerts, action sheets and sheets with detents, presented the way UIKit presents them. */
const meta: Meta = { title: 'Components/Presentation', tags: ['autodocs'] };
export default meta;

export const Alert: StoryObj<{ title: string; message: string }> = {
  args: { title: 'Delete Project?', message: 'Its issues and pages are deleted too. You can undo this.' },
  parameters: {
    docs: {
      description: {
        story: `A centred alert: two actions side by side, three or more stacked, cancel and the preferred action in semibold. Usage:

\`\`\`ts
const alert = new UIAlertController({ title: 'New Page', message: 'Name the page.', preferredStyle: 'alert' });
alert.addTextField((tf) => { tf.placeholder = 'Title'; });                 // addTextField(configurationHandler:)
alert.addAction(new UIAlertAction({ title: 'Cancel', style: 'cancel' }));
const create = new UIAlertAction({ title: 'Create', handler: () => console.log(alert.textFields[0].text) });
alert.addAction(create);
alert.preferredAction = create;                                             // Return triggers it
window.append(alert);
alert.present();
\`\`\`
Use \`preferred-style="actionSheet"\` for an action sheet (see Action Sheet).`,
      },
    },
  },
  render: (a) => html`${screen('Alert', html``)}
    <ui-alert-controller title=${a.title} message=${a.message} preferred-style="alert" presented>
      <ui-alert-action title="Cancel" action-style="cancel"></ui-alert-action>
      <ui-alert-action title="Delete" action-style="destructive"></ui-alert-action>
    </ui-alert-controller>`,
};

export const SheetDetents: StoryObj<{ detent: string; grabber: boolean; undimmed: string }> = {
  args: { detent: 'medium', grabber: true, undimmed: '' },
  argTypes: {
    detent: { control: 'inline-radio', options: ['medium', 'large'], description: 'UISheetPresentationController.selectedDetentIdentifier' },
    grabber: { control: 'boolean', description: 'UISheetPresentationController.prefersGrabberVisible' },
    undimmed: { control: 'inline-radio', options: ['', 'medium'], description: 'UISheetPresentationController.largestUndimmedDetentIdentifier' },
  },
  parameters: {
    docs: {
      description: {
        story: `A sheet with medium and large detents, a grabber and a selected detent. Drag the grabber to change detent, or set \`selectedDetentIdentifier\`. Usage:

\`\`\`ts
const sheet = document.createElement('ui-sheet');
sheet.detents = ['medium', 'large'];               // sheetPresentationController.detents
sheet.selectedDetentIdentifier = 'medium';         // .selectedDetentIdentifier
sheet.prefersGrabberVisible = true;                // .prefersGrabberVisible
sheet.largestUndimmedDetentIdentifier = 'medium';  // .largestUndimmedDetentIdentifier
sheet.addEventListener('didChangeSelectedDetentIdentifier', (e) => console.log(e.detail.identifier));
sheet.append(contentView);
window.append(sheet);
sheet.present();
\`\`\``,
      },
    },
  },
  render: (a) => html`${screen('Sheet Detents', html``)}
    <ui-sheet detents="medium,large" selected-detent-identifier=${a.detent} ?prefers-grabber-visible=${a.grabber}
      largest-undimmed-detent-identifier=${a.undimmed || nothing} presented></ui-sheet>`,
};

export const ActionSheet: StoryObj = {
  parameters: { docs: { description: { story: `UIAlertController with the action sheet style. Usage:\n\n\`\`\`html\n<ui-alert-controller title="Move Issue" preferred-style="actionSheet" presented>\n  <ui-alert-action title="To Do"></ui-alert-action>\n  <ui-alert-action title="Cancel" action-style="cancel"></ui-alert-action>\n</ui-alert-controller>\n\`\`\`` } } },
  render: () => html`${screen('Action Sheet', html``)}
    <ui-alert-controller title="Move Issue" preferred-style="actionSheet" presented>
      <ui-alert-action title="To Do"></ui-alert-action>
      <ui-alert-action title="In Progress"></ui-alert-action>
      <ui-alert-action title="Done"></ui-alert-action>
      <ui-alert-action title="Cancel" action-style="cancel"></ui-alert-action>
    </ui-alert-controller>`,
};

const presentCode = (body: string) => `\`\`\`ts\n${body}\n\`\`\``;

export const FormSheet: StoryObj<{ style: string }> = {
  args: { style: 'formSheet' },
  argTypes: { style: { control: 'inline-radio', options: ['pageSheet', 'formSheet'], description: 'UIViewController.modalPresentationStyle' } },
  parameters: {
    docs: {
      description: {
        story: `\`.pageSheet\` and \`.formSheet\`. In regular width a form sheet is a centred card; in compact width both are bottom sheets. Usage:\n\n${presentCode(`const vc = document.createElement('ui-view-controller');
vc.modalPresentationStyle = 'formSheet';   // or 'pageSheet'
await presenter.present(vc, true);          // present(_:animated:)
await vc.dismiss(true);                     // dismiss(animated:)`)}`,
      },
    },
  },
  render: (a) => html`${screen('Form Sheet', html``)}
    <ui-sheet modal-presentation-style=${a.style} presented></ui-sheet>`,
};

export const PopoverPresentation: StoryObj = {
  parameters: {
    docs: {
      description: {
        story: `UIPopoverPresentationController: \`sourceView\` / \`sourceItem\` / \`sourceRect\`, \`permittedArrowDirections\`, sized by \`preferredContentSize\`. In compact width a popover adapts to a sheet, configured by \`adaptiveSheetPresentationController\`. Usage:\n\n${presentCode(`vc.modalPresentationStyle = 'popover';
vc.preferredContentSize = { width: 320, height: 240 };
const pop = vc.popoverPresentationController;
pop.sourceItem = barButtonItem;             // or pop.sourceView + pop.sourceRect
pop.permittedArrowDirections = 'up';
pop.adaptiveSheetPresentationController.detents = ['medium'];
await presenter.present(vc, true);`)}`,
      },
    },
  },
  render: () => html`${screen('Popover', html``)}
    <ui-alert-controller title="Move Issue" preferred-style="actionSheet" presented>
      <ui-alert-action title="To Do"></ui-alert-action>
      <ui-alert-action title="Done"></ui-alert-action>
      <ui-alert-action title="Cancel" action-style="cancel"></ui-alert-action>
    </ui-alert-controller>`,
};

export const ModalInPresentation: StoryObj<{ modal: boolean }> = {
  args: { modal: true },
  argTypes: { modal: { control: 'boolean', description: 'UIViewController.isModalInPresentation' } },
  parameters: {
    docs: {
      description: {
        story: `While \`isModalInPresentation\` is true a swipe down or a tap outside does not dismiss the sheet; the presentation controller's delegate hears \`presentationControllerDidAttemptToDismiss\` instead (commonly to confirm discarding edits). Usage:\n\n${presentCode(`vc.isModalInPresentation = true;
vc.presentationController.delegate = {
  presentationControllerDidAttemptToDismiss() { showDiscardConfirmation(); },
  presentationControllerDidDismiss() { /* the user dismissed it */ },
};
await presenter.present(vc, true);
// Edits saved: vc.isModalInPresentation = false; syncModality(vc);`)}`,
      },
    },
  },
  render: (a) => html`${screen('Modal In Presentation', html``)}
    <ui-sheet modal-presentation-style="pageSheet" ?is-modal-in-presentation=${a.modal} presented></ui-sheet>`,
};

// ── UIViewController: present/dismiss, child containment, editButtonItem ──

/** A navigation controller around a view controller with a label, built the way app code builds it. */
function demoController(title: string, text: string) {
  const nav = document.createElement('ui-navigation-controller');
  const vc = document.createElement('ui-view-controller') as import('uikit-lit').UIViewController;
  vc.title = title; vc.viewBackgroundColor = 'systemGroupedBackground';
  const label = document.createElement('ui-label'); label.text = text; label.setAttribute('slot', '');
  vc.append(label); nav.append(vc);
  return { nav, vc, label };
}

export const PresentDismiss: StoryObj = {
  parameters: {
    docs: {
      description: {
        story: `\`present(_:animated:)\` / \`dismiss(animated:)\` on a view controller. The presented controller takes the style set by \`modalPresentationStyle\`, \`sheetPresentationController\` or \`popoverPresentationController\`; \`presentedViewController\` / \`presentingViewController\` report the pair. Tap the button to present. Usage:\n\n${presentCode(`const vc = document.createElement('ui-view-controller');
vc.title = 'New Issue';
vc.modalPresentationStyle = 'pageSheet';
await presenter.present(vc, true);
presenter.presentedViewController === vc;   // true
await vc.dismiss(true);`)}`,
      },
    },
  },
  render: () => {
    const { nav, vc } = demoController('Present', 'Tap Present to show a page sheet.');
    const item = document.createElement('ui-bar-button-item') as import('uikit-lit').UIBarButtonItem;
    item.title = 'Present'; item.slot = 'trailing-items';
    item.addEventListener('primaryActionTriggered', async () => {
      const next = document.createElement('ui-view-controller') as import('uikit-lit').UIViewController;
      next.title = 'New Issue'; next.modalPresentationStyle = 'pageSheet'; next.viewBackgroundColor = 'systemGroupedBackground';
      const done = document.createElement('ui-bar-button-item') as import('uikit-lit').UIBarButtonItem;
      done.systemItem = 'done'; done.slot = 'trailing-items';
      done.addEventListener('primaryActionTriggered', () => next.dismiss(true));
      next.append(done);
      await vc.present(next, true);
    });
    vc.append(item);
    return html`${nav}`;
  },
};

export const ChildContainment: StoryObj = {
  parameters: {
    docs: {
      description: {
        story: `Child view-controller containment: \`addChild\`, \`didMove(toParent:)\`, \`removeFromParent\` and \`transition(from:to:duration:options:)\` with a cross-dissolve, as a reader that swaps with an editor. Tap Edit to dissolve between the children. Usage:\n\n${presentCode(`parent.addChild(reader);
parent.append(reader);
reader.didMove(parent);

reader.willMove(null);               // before the swap
parent.addChild(editor);
await parent.transition(reader, editor, 0.25, ['transitionCrossDissolve']);
reader.removeFromParent();`)}`,
      },
    },
  },
  render: () => {
    const { nav, vc } = demoController('Containment', '');
    const make = (text: string) => { const c = document.createElement('ui-view-controller') as import('uikit-lit').UIViewController; const l = document.createElement('ui-label'); l.text = text; c.append(l); return c; };
    const reader = make('Reader: read-only text.'), editor = make('Editor: editable text.');
    vc.addChild(reader); vc.append(reader); reader.didMove(vc);
    let showing = reader;
    const item = document.createElement('ui-bar-button-item') as import('uikit-lit').UIBarButtonItem;
    item.title = 'Swap'; item.slot = 'trailing-items';
    item.addEventListener('primaryActionTriggered', async () => {
      const to = showing === reader ? editor : reader;
      vc.addChild(to);
      await vc.transition(showing, to, 0.25, ['transitionCrossDissolve']);
      showing.removeFromParent(); to.didMove(vc); showing = to;
    });
    vc.append(item);
    return html`${nav}`;
  },
};

export const EditButtonItem: StoryObj = {
  parameters: {
    docs: {
      description: {
        story: `\`editButtonItem\` toggles Edit and Done and calls \`setEditing(_:animated:)\`; override it to propagate editing to your content. Usage:\n\n${presentCode(`class PagesController extends UIViewController {
  override setEditing(editing: boolean, animated: boolean) {
    super.setEditing(editing, animated);
    this.collectionView.isEditing = editing;
  }
}
vc.editButtonItem.slot = 'trailing-items';
vc.append(vc.editButtonItem);`)}`,
      },
    },
  },
  render: () => {
    const { nav, vc, label } = demoController('Edit Button', 'Not editing');
    const base = vc.setEditing.bind(vc);
    vc.setEditing = (editing: boolean, animated: boolean) => { base(editing, animated); label.text = editing ? 'Editing' : 'Not editing'; };
    vc.editButtonItem.slot = 'trailing-items';
    vc.append(vc.editButtonItem);
    return html`${nav}`;
  },
};
