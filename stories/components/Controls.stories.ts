import type { Meta, StoryObj } from '@storybook/web-components-vite';
import { html } from 'lit';
import { screen } from '../support/device';

/** Controls (UIControl subclasses), with UIKit's property names as attributes. */
const meta: Meta = { title: 'Components/Controls' };
export default meta;

export const Button: StoryObj<{ configuration: string; title: string; subtitle: string; image: string; buttonSize: string; enabled: boolean }> = {
  args: { configuration: 'filled', title: 'Button', subtitle: '', image: 'star.fill', buttonSize: 'medium', enabled: true },
  argTypes: {
    configuration: { control: 'select', options: ['plain', 'tinted', 'gray', 'filled', 'borderless', 'bordered', 'borderedTinted', 'borderedProminent'], description: 'UIButton.Configuration' },
    buttonSize: { control: 'select', options: ['mini', 'small', 'medium', 'large'], description: 'UIButton.Configuration.buttonSize' },
  },
  parameters: {
    docs: {
      description: {
        story: `UIButton.Configuration (\`.plain\`, \`.filled\` and the other styles). Usage:

\`\`\`ts
const button = new UIButton({ configuration: UIButtonConfiguration.filled() });
button.configuration!.title = 'Button';
button.configuration!.image = 'star.fill';
\`\`\``,
      },
    },
  },
  render: (a) => screen('Button', html`<ui-button configuration=${a.configuration} title=${a.title} subtitle=${a.subtitle || ''} image=${a.image || ''}
    button-size=${a.buttonSize} ?disabled=${!a.enabled}></ui-button>`),
};

export const Switch: StoryObj<{ on: boolean; onTintColor: string; enabled: boolean }> = {
  args: { on: true, onTintColor: '', enabled: true },
  argTypes: {
    on: { description: 'UISwitch.isOn' },
    onTintColor: { control: 'color', description: 'UISwitch.onTintColor (empty = systemGreen)' },
  },
  parameters: {
    docs: {
      description: {
        story: `UISwitch: 51×31, tap or drag to toggle, fires \`valueChanged\`. Usage:

\`\`\`ts
const sw = document.createElement('ui-switch');
sw.isOn = true;
sw.onTintColor = 'systemBlue';
sw.addTarget(null, { action: () => console.log(sw.isOn), for: 'valueChanged' });
sw.setOn(false, true); // setOn(_:animated:)
\`\`\``,
      },
    },
  },
  render: (a) => screen('Switch', html`<ui-switch ?on=${a.on} on-tint-color=${a.onTintColor || ''} ?disabled=${!a.enabled}></ui-switch>`),
};

export const ProgressView: StoryObj<{ progress: number; progressViewStyle: string }> = {
  args: { progress: 0.6, progressViewStyle: 'default' },
  argTypes: {
    progress: { control: { type: 'range', min: 0, max: 1, step: 0.05 }, description: 'UIProgressView.progress' },
    progressViewStyle: { control: 'select', options: ['default', 'bar'], description: 'UIProgressView.progressViewStyle' },
  },
  parameters: {
    docs: {
      description: {
        story: `UIProgressView with the default and bar styles. Usage:

\`\`\`ts
const bar = document.createElement('ui-progress-view');
bar.progressViewStyle = 'default';
bar.progress = 0.6;
\`\`\``,
      },
    },
  },
  render: (a) => screen('Progress View', html`<ui-progress-view progress=${a.progress} progress-view-style=${a.progressViewStyle} style="width:240px"></ui-progress-view>`),
};

export const SegmentedControl: StoryObj<{ items: string; selected: number }> = {
  args: { items: 'To Do, In Progress, Done', selected: 0 },
  parameters: {
    docs: {
      description: {
        story: `UISegmentedControl, including segments created from UIActions. Usage:

\`\`\`ts
const control = new UISegmentedControl({ items: ['Day', 'Week', 'Month', 'Year'] });
control.selectedSegmentIndex = 1;
control.addAction(() => console.log(control.selectedSegmentIndex), 'valueChanged');

// UISegmentedControl(frame:actions:): each action is a segment, its handler runs on selection
const actions = new UISegmentedControl({ actions: [
  new UIAction({ title: 'List', handler: () => {} }),
  new UIAction({ title: 'Grid', handler: () => {} }),
] });
\`\`\``,
      },
    },
  },
  render: (a) => screen('Segmented Control', html`<ui-segmented-control items=${a.items} selected-segment-index=${a.selected}></ui-segmented-control>`),
};

export const Slider: StoryObj<{ value: number }> = {
  args: { value: 0.5 },
  argTypes: { value: { control: { type: 'range', min: 0, max: 1, step: 0.01 } } },
  parameters: { docs: { description: { story: `UISlider with minimum and maximum value images. Usage:\n\n\`\`\`html\n<ui-slider value="0.5" minimum-value-image="sun.min" maximum-value-image="sun.max"></ui-slider>\n\`\`\`` } } },
  render: (a) => screen('Slider', html`<ui-slider value=${a.value} minimum-value-image="sun.min" maximum-value-image="sun.max"></ui-slider>`),
};

export const Stepper: StoryObj<{ value: number }> = {
  args: { value: 3 },
  parameters: { docs: { description: { story: `UIStepper. Usage:\n\n\`\`\`html\n<ui-stepper value="3"></ui-stepper>\n\`\`\`` } } },
  render: (a) => screen('Stepper', html`<ui-stepper value=${a.value}></ui-stepper>`),
};

export const TextField: StoryObj<{ placeholder: string; text: string; clearButtonMode: string; returnKeyType: string; autocapitalizationType: string }> = {
  args: { placeholder: 'Project name', text: '', clearButtonMode: 'whileEditing', returnKeyType: 'done', autocapitalizationType: 'sentences' },
  argTypes: {
    clearButtonMode: { control: 'select', options: ['never', 'whileEditing', 'unlessEditing', 'always'], description: 'UITextField.clearButtonMode' },
    returnKeyType: { control: 'select', options: ['default', 'go', 'search', 'send', 'next', 'done', 'continue'], description: 'UITextInputTraits.returnKeyType' },
    autocapitalizationType: { control: 'select', options: ['none', 'words', 'sentences', 'allCharacters'], description: 'UITextInputTraits.autocapitalizationType' },
  },
  parameters: {
    docs: {
      description: {
        story: `Placeholder, autocapitalization, return key and clear button, plus the UITextFieldDelegate hooks. The insertion point is drawn by the kit (2 pt, #426BF2, steady for 5 s after it moves, then blinking; override with \`--ui-text-cursor\`). Usage:

\`\`\`ts
const field = document.createElement('ui-text-field');
field.borderStyle = 'roundedRect';
field.placeholder = 'Project name';
field.clearButtonMode = 'whileEditing';
field.returnKeyType = 'done';
field.autocapitalizationType = 'sentences';
field.delegate = {
  textFieldDidBeginEditing: (tf) => {},
  textFieldDidEndEditing: (tf) => {},
  textFieldShouldReturn: (tf) => { tf.resignFirstResponder(); return true; },
  // typing, pasting and deleting; false keeps the text
  shouldChangeCharactersIn: (tf, range, string) => string !== ' ',
};
\`\`\``,
      },
    },
  },
  render: (a) => screen('Text Field', html`<ui-text-field border-style="roundedRect" placeholder=${a.placeholder} text=${a.text}
    clear-button-mode=${a.clearButtonMode} return-key-type=${a.returnKeyType} autocapitalization-type=${a.autocapitalizationType}
    .delegate=${{ shouldChangeCharactersIn: (_tf: unknown, _r: unknown, s: string) => s !== ' ' }}></ui-text-field>`),
};

export const SearchBar: StoryObj<{ placeholder: string; showsCancelButton: boolean; scopeButtonTitles: string; showsScopeBar: boolean; selectedScopeButtonIndex: number }> = {
  args: { placeholder: 'Search', showsCancelButton: false, scopeButtonTitles: 'All,Open,Done', showsScopeBar: true, selectedScopeButtonIndex: 0 },
  parameters: {
    docs: {
      description: {
        story: `UISearchBar with a scope bar (\`scopeButtonTitles\`, \`selectedScopeButtonIndex\`) and the UISearchBarDelegate hooks. Usage:

\`\`\`ts
const bar = document.createElement('ui-search-bar');
bar.placeholder = 'Search';
bar.showsCancelButton = true;
bar.scopeButtonTitles = ['All', 'Open', 'Done'];
bar.showsScopeBar = true;
bar.delegate = {
  textDidChange: (sb, text) => {},
  searchBarSearchButtonClicked: (sb) => sb.resignFirstResponder(),
  searchBarCancelButtonClicked: (sb) => {},
  selectedScopeButtonIndexDidChange: (sb, scope) => {},
};
\`\`\``,
      },
    },
  },
  render: (a) => screen('Search Bar', html`<ui-search-bar placeholder=${a.placeholder} ?shows-cancel-button=${a.showsCancelButton}
    .scopeButtonTitles=${a.scopeButtonTitles.split(',').map((s) => s.trim())} ?shows-scope-bar=${a.showsScopeBar}
    selected-scope-button-index=${a.selectedScopeButtonIndex}></ui-search-bar>`),
};

const caption = (text: string) => html`<ui-label font="footnote" text-color="secondaryLabel" text=${text}></ui-label>`;
const row = (...items: unknown[]) => html`<div style="display:flex;flex-wrap:wrap;gap:12px;align-items:center">${items}</div>`;

export const AllControls: StoryObj = {
  parameters: {
    docs: {
      description: {
        story: `Every form control on one screen, in the Fleet look: buttons, switches, segmented control, slider, stepper, progress, text fields, search bar and date picker. Each one is the component documented in its own story above.`,
      },
    },
  },
  render: () => screen('Controls', html`
    ${caption('Buttons')}
    ${row(html`<ui-button configuration="filled" title="Filled"></ui-button>`, html`<ui-button configuration="tinted" title="Tinted"></ui-button>`,
      html`<ui-button configuration="gray" title="Gray"></ui-button>`, html`<ui-button configuration="plain" title="Plain"></ui-button>`)}
    ${row(html`<ui-button configuration="bordered" title="Bordered"></ui-button>`, html`<ui-button configuration="filled" title="Disabled" disabled></ui-button>`,
      html`<ui-button configuration="filled" title="Add" image="plus"></ui-button>`)}
    ${caption('Switch and stepper')}
    ${row(html`<ui-switch on></ui-switch>`, html`<ui-switch></ui-switch>`, html`<ui-switch on disabled></ui-switch>`, html`<ui-stepper value="3"></ui-stepper>`)}
    ${caption('Segmented control')}
    <ui-segmented-control items="To Do, In Progress, Done" selected-segment-index="1"></ui-segmented-control>
    ${caption('Slider')}
    <ui-slider value="0.4" minimum-value-image="sun.min" maximum-value-image="sun.max"></ui-slider>
    ${caption('Progress')}
    <ui-progress-view progress="0.6"></ui-progress-view>
    ${caption('Text field')}
    <ui-text-field border-style="roundedRect" placeholder="Project name"></ui-text-field>
    <ui-text-field border-style="roundedRect" placeholder="Project name" text="Mobile App"></ui-text-field>
    <ui-text-field border-style="roundedRect" placeholder="Project name" text="Focused" editing></ui-text-field>
    ${caption('Search bar')}
    <ui-search-bar placeholder="Search"></ui-search-bar>
    ${caption('Date picker')}
    <ui-date-picker preferred-date-picker-style="compact"></ui-date-picker>`),
};
