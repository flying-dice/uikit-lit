import type { Meta, StoryObj } from '@storybook/web-components-vite';
import { html } from 'lit';
import { screen } from '../support/device';

/** Presented UI: alerts, action sheets and sheets with detents, presented the way UIKit presents them. */
const meta: Meta = { title: 'Components/Presentation' };
export default meta;

export const Alert: StoryObj<{ title: string; message: string }> = {
  args: { title: 'Delete Project?', message: 'Its issues and pages are deleted too. You can undo this.' },
  render: (a) => html`${screen('Alert', html``)}
    <ui-alert-controller title=${a.title} message=${a.message} preferred-style="alert" presented>
      <ui-alert-action title="Cancel" action-style="cancel"></ui-alert-action>
      <ui-alert-action title="Delete" action-style="destructive"></ui-alert-action>
    </ui-alert-controller>`,
};

export const ActionSheet: StoryObj = {
  render: () => html`${screen('Action Sheet', html``)}
    <ui-alert-controller title="Move Issue" preferred-style="actionSheet" presented>
      <ui-alert-action title="To Do"></ui-alert-action>
      <ui-alert-action title="In Progress"></ui-alert-action>
      <ui-alert-action title="Done"></ui-alert-action>
      <ui-alert-action title="Cancel" action-style="cancel"></ui-alert-action>
    </ui-alert-controller>`,
};
