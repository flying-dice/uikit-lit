import type { Meta, StoryObj } from '@storybook/web-components-vite';
import { html } from 'lit';
import { screen } from '../support/device';

/** UILabel, with UIKit's property names as attributes. */
const meta: Meta = { title: 'Components/Label' };
export default meta;

export const Label: StoryObj<{ text: string; font: string; textColor: string; numberOfLines: number; textAlignment: string }> = {
  name: 'Label (text style, colour, lines)',
  args: {
    text: 'Offline map downloads for saved trails and the routes between them',
    font: 'body', textColor: 'label', numberOfLines: 0, textAlignment: 'natural',
  },
  argTypes: {
    font: { control: 'select', options: ['largeTitle', 'title1', 'title2', 'title3', 'headline', 'body', 'callout', 'subheadline', 'footnote', 'caption1', 'caption2'], description: 'UILabel.font (UIFont.TextStyle)' },
    textColor: { control: 'select', options: ['label', 'secondaryLabel', 'tertiaryLabel', 'systemRed', 'systemBlue'], description: 'UILabel.textColor' },
    textAlignment: { control: 'select', options: ['natural', 'left', 'center', 'right'], description: 'UILabel.textAlignment' },
    numberOfLines: { control: { type: 'number', min: 0, max: 6 }, description: 'UILabel.numberOfLines (0 = unlimited)' },
  },
  parameters: {
    docs: {
      description: {
        story: `UILabel with a text style, colour and line count. Usage:

\`\`\`ts
const label = document.createElement('ui-label');
label.text = 'Offline map downloads for saved trails';
label.font = 'body';              // a UIFont.TextStyle or a UIFont
label.textColor = 'secondaryLabel';
label.numberOfLines = 0;          // 0 = wrap onto as many lines as needed
label.textAlignment = 'natural';
// attributed text: label.attributedText = new NSAttributedString(...)
\`\`\``,
      },
    },
  },
  render: (a) => screen('Label', html`<ui-label style="display:block;width:300px" text=${a.text} font=${a.font} text-color=${a.textColor}
    number-of-lines=${a.numberOfLines} text-alignment=${a.textAlignment}></ui-label>`),
};
