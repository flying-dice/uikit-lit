import type { Meta, StoryObj } from '@storybook/web-components-vite';
import { html } from 'lit';
import { screen } from '../support/device';

/** Content views: text, symbols, dates and stacks, with UIKit's property names as attributes. */
const meta: Meta = { title: 'Components/Content' };
export default meta;

export const TextView: StoryObj<{ editable: boolean; selectable: boolean; scrollEnabled: boolean; text: string }> = {
  args: { editable: true, selectable: true, scrollEnabled: false, text: 'Let hikers save a trail’s map tiles to use with no signal.' },
  parameters: {
    docs: {
      description: {
        story: `Plain-text editing (self-sizing when \`isScrollEnabled\` is false) or read-only \`attributedText\` with paragraph styles, fonts, colours and links. Usage:

\`\`\`ts
const textView = new UITextView();
textView.isEditable = false;
textView.isSelectable = true;
textView.isScrollEnabled = false;      // grows with its text, as in a cell
textView.textContainerInset = UIEdgeInsetsZero;
textView.textContainer.lineFragmentPadding = 0;
textView.font = UIFont.preferredFont('body');
textView.attributedText = new NSAttributedString('Hello', { font: textView.font });
textView.delegate = { textViewDidChange: (tv) => {} };
\`\`\``,
      },
    },
  },
  render: (a) => screen('Text View', html`<ui-text-view style="background:var(--ui-color-secondary-system-grouped-background);min-height:90px"
    ?editable=${a.editable} ?selectable=${a.selectable} ?scroll-enabled=${a.scrollEnabled} .text=${a.text}></ui-text-view>`),
};

export const ImageView: StoryObj<{ image: string; pointSize: number; symbolWeight: string; symbolScale: string }> = {
  args: { image: 'star.fill', pointSize: 28, symbolWeight: 'regular', symbolScale: 'medium' },
  argTypes: {
    symbolWeight: { control: 'select', options: ['ultraLight', 'thin', 'light', 'regular', 'medium', 'semibold', 'bold', 'heavy', 'black'] },
    symbolScale: { control: 'select', options: ['small', 'medium', 'large'] },
  },
  parameters: {
    docs: {
      description: {
        story: `An SF Symbol (or URL image) with UIKit's symbol geometry for every weight and scale, tinted by \`tintColor\`. Usage:

\`\`\`ts
const icon = new UIImageView();
icon.image = UIImage.systemImage('star.fill', UIImageSymbolConfiguration.withPointSize(28, 'regular'));
icon.tintColor = UIColor.systemYellow;
\`\`\``,
      },
    },
  },
  render: (a) => screen('Image View', html`<ui-image-view image=${a.image} point-size=${a.pointSize} symbol-weight=${a.symbolWeight}
    symbol-scale=${a.symbolScale} tint-color="systemYellow"></ui-image-view>`),
};

export const DatePicker: StoryObj<{ preferredDatePickerStyle: string }> = {
  args: { preferredDatePickerStyle: 'compact' },
  argTypes: { preferredDatePickerStyle: { control: 'select', options: ['compact', 'inline'], description: 'UIDatePicker.preferredDatePickerStyle' } },
  parameters: {
    docs: {
      description: {
        story: `Date mode: \`.compact\` (a capsule, label coloured at rest and tinted while its calendar is presented; the calendar opens as an arrowless translucent overlay above it on iPhone, a popover on iPad) or \`.inline\` (the month calendar). Usage:

\`\`\`ts
const picker = new UIDatePicker();
picker.datePickerMode = 'date';
picker.preferredDatePickerStyle = 'compact';
picker.minimumDate = new Date(2026, 0, 1);
picker.addEventListener('valueChanged', (e) => console.log(e.detail.date));
\`\`\``,
      },
    },
  },
  render: (a) => screen('Date Picker', html`<ui-date-picker preferred-date-picker-style=${a.preferredDatePickerStyle}></ui-date-picker>`),
};

export const InlineTouchDatePicker: StoryObj = {
  parameters: { docs: { description: { story: "The touch-targets attribute gives the inline calendar a static month label and at least 44 CSS pixels per arrow and date. Allow 308 CSS pixels for the seven date columns." } } },
  render: () => screen('Date Picker with Touch Targets', html`
    <ui-date-picker preferred-date-picker-style="inline" touch-targets .date=${new Date(2026, 11, 3)}></ui-date-picker>`),
};

export const StackView: StoryObj<{ axis: string; spacing: number; alignment: string; distribution: string }> = {
  args: { axis: 'horizontal', spacing: 8, alignment: 'center', distribution: 'fill' },
  argTypes: {
    axis: { control: 'select', options: ['horizontal', 'vertical'] },
    alignment: { control: 'select', options: ['fill', 'leading', 'top', 'center', 'trailing', 'bottom', 'firstBaseline', 'lastBaseline'] },
    distribution: { control: 'select', options: ['fill', 'fillEqually', 'fillProportionally', 'equalSpacing', 'equalCentering'] },
  },
  parameters: {
    docs: {
      description: {
        story: `Lays out arranged subviews in a row or column; hidden subviews drop out. Usage:

\`\`\`ts
const stack = new UIStackView([titleLabel, keyLabel]);
stack.axis = 'vertical';
stack.spacing = 4;
stack.alignment = 'leading';
stack.distribution = 'fill';
stack.setCustomSpacing(12, titleLabel);
\`\`\``,
      },
    },
  },
  render: (a) => screen('Stack View', html`<ui-stack-view axis=${a.axis} spacing=${a.spacing} alignment=${a.alignment} distribution=${a.distribution}>
    <ui-label text="One"></ui-label><ui-label text="Two"></ui-label><ui-label text="Three"></ui-label></ui-stack-view>`),
};
