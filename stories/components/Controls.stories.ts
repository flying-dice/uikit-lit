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
  render: (a) => screen('Button', html`<ui-button configuration=${a.configuration} title=${a.title} subtitle=${a.subtitle || ''} image=${a.image || ''}
    button-size=${a.buttonSize} ?disabled=${!a.enabled}></ui-button>`),
};

export const Switch: StoryObj<{ on: boolean; enabled: boolean }> = {
  args: { on: true, enabled: true },
  render: (a) => screen('Switch', html`<ui-switch ?on=${a.on} ?disabled=${!a.enabled}></ui-switch>`),
};

export const SegmentedControl: StoryObj<{ items: string; selected: number }> = {
  args: { items: 'To Do, In Progress, Done', selected: 0 },
  render: (a) => screen('Segmented Control', html`<ui-segmented-control items=${a.items} selected-segment-index=${a.selected}></ui-segmented-control>`),
};

export const Slider: StoryObj<{ value: number }> = {
  args: { value: 0.5 },
  argTypes: { value: { control: { type: 'range', min: 0, max: 1, step: 0.01 } } },
  render: (a) => screen('Slider', html`<ui-slider value=${a.value} minimum-value-image="sun.min" maximum-value-image="sun.max"></ui-slider>`),
};

export const Stepper: StoryObj<{ value: number }> = {
  args: { value: 3 },
  render: (a) => screen('Stepper', html`<ui-stepper value=${a.value}></ui-stepper>`),
};

export const TextField: StoryObj<{ placeholder: string; text: string }> = {
  args: { placeholder: 'Project name', text: '' },
  render: (a) => screen('Text Field', html`<ui-text-field border-style="roundedRect" placeholder=${a.placeholder} text=${a.text}></ui-text-field>`),
};
