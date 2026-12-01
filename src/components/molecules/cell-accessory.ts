/**
 * UICellAccessory (UICellAccessory.h) — data + rendering.
 * Types: disclosureIndicator, outlineDisclosure, checkmark, detail, delete, insert,
 * reorder, multiselect, popUpMenu, label, customView.
 */
import { html, nothing, type TemplateResult } from 'lit';
import { cssColor, type UIColor } from '../../foundation/color.js';
import { fontDeclarations } from '../shared.js';
import type { UIMenu } from '../../foundation/menu.js';
import '../atoms/image-view.js';

export type UICellAccessoryType =
  | 'disclosureIndicator' | 'outlineDisclosure' | 'checkmark' | 'detail' | 'delete' | 'insert'
  | 'reorder' | 'multiselect' | 'popUpMenu' | 'label' | 'customView';
export type UICellAccessoryDisplayedState = 'always' | 'whenEditing' | 'whenNotEditing';
export type UICellAccessoryPlacement = 'leading' | 'trailing';

export interface UICellAccessory {
  type: UICellAccessoryType;
  displayed?: UICellAccessoryDisplayedState;
  isHidden?: boolean;
  tintColor?: string | UIColor | null;
  reservedLayoutWidth?: number;
  /** label */
  text?: string;
  font?: string;
  /** delete / insert / multiselect */
  backgroundColor?: string | UIColor | null;
  /** outlineDisclosure */
  style?: 'automatic' | 'header' | 'cell';
  /** popUpMenu: tapping the cell shows the menu; a single-selection menu shows its selected element. */
  menu?: UIMenu;
  /** popUpMenu(_:selectedElementDidChangeHandler:) */
  selectedElementDidChangeHandler?: (menu: UIMenu) => void;
  /** customView */
  view?: HTMLElement;
  placement?: UICellAccessoryPlacement;
  actionHandler?: () => void;
}

type Options = Omit<Partial<UICellAccessory>, 'type'>;
/** UICellAccessory's factory methods: `UICellAccessory.disclosureIndicator()`, `.label('3')`, `.popUpMenu(menu)`, … */
export const UICellAccessory = {
  disclosureIndicator: (o: Options = {}): UICellAccessory => ({ ...o, type: 'disclosureIndicator' }),
  outlineDisclosure: (o: Options = {}): UICellAccessory => ({ ...o, type: 'outlineDisclosure' }),
  checkmark: (o: Options = {}): UICellAccessory => ({ ...o, type: 'checkmark' }),
  detail: (o: Options = {}): UICellAccessory => ({ ...o, type: 'detail' }),
  delete: (o: Options = {}): UICellAccessory => ({ ...o, type: 'delete' }),
  insert: (o: Options = {}): UICellAccessory => ({ ...o, type: 'insert' }),
  reorder: (o: Options = {}): UICellAccessory => ({ ...o, type: 'reorder' }),
  multiselect: (o: Options = {}): UICellAccessory => ({ ...o, type: 'multiselect' }),
  label: (text: string, o: Options = {}): UICellAccessory => ({ ...o, type: 'label', text }),
  popUpMenu: (menu: UIMenu, o: Options = {}): UICellAccessory => ({ ...o, type: 'popUpMenu', menu }),
  customView: (view: HTMLElement, o: Options = {}): UICellAccessory => ({ ...o, type: 'customView', view }),
};

/** Where UIKit places each accessory and when it shows it by default. */
export const accessoryDefaults: Record<UICellAccessoryType, { placement: UICellAccessoryPlacement; displayed: UICellAccessoryDisplayedState }> = {
  disclosureIndicator: { placement: 'trailing', displayed: 'always' },
  outlineDisclosure: { placement: 'trailing', displayed: 'always' },
  checkmark: { placement: 'trailing', displayed: 'always' },
  detail: { placement: 'trailing', displayed: 'always' },
  delete: { placement: 'leading', displayed: 'whenEditing' },
  insert: { placement: 'leading', displayed: 'whenEditing' },
  reorder: { placement: 'trailing', displayed: 'whenEditing' },
  multiselect: { placement: 'leading', displayed: 'whenEditing' },
  popUpMenu: { placement: 'trailing', displayed: 'always' },
  label: { placement: 'trailing', displayed: 'always' },
  customView: { placement: 'trailing', displayed: 'always' },
};

export function parseAccessories(value: string | null): UICellAccessory[] {
  if (!value) return [];
  return value.split(/[\s,]+/).filter(Boolean).map((t) => {
    const [type, arg] = t.split(':');
    return type === 'label' ? { type: 'label', text: decodeURIComponent(arg ?? '') } : { type: type as UICellAccessoryType };
  });
}

export function isAccessoryVisible(a: UICellAccessory, editing: boolean): boolean {
  if (a.isHidden) return false;
  const d = a.displayed ?? accessoryDefaults[a.type].displayed;
  return d === 'always' || (d === 'whenEditing' ? editing : !editing);
}

export function renderAccessory(a: UICellAccessory, state: { selected: boolean; expanded: boolean; foreground?: string}): TemplateResult | typeof nothing {
  const fg = state.foreground;
  const tint = (fallback: string) => fg ?? cssColor(a.tintColor ?? fallback);
  const sym = (name: string, size: number, weight: string, color: string, extra = '') =>
    html`<ui-image-view .image=${name} point-size=${size} symbol-weight=${weight} tint-color=${color} style=${extra}></ui-image-view>`;
  // probe (list-accessories): the disclosure chevron is centred in a fixed box and the detail button is a square
  // control; accessory spacing is measured between those boxes.
  const box = a.type === 'disclosureIndicator' || a.type === 'outlineDisclosure' || a.type === 'popUpMenu' ? 'var(--ui-m-disclosure-accessory-width)'
    : a.type === 'detail' ? 'var(--ui-m-detail-accessory-size)'
    // probe (list-inset-grouped): the 19 pt checkmark image sits at 328.5 in a 350 pt cell, 2.5 pt in from the edge: centred in a 24 pt box
    : a.type === 'checkmark' ? '24px' : null;
  const wrap = (content: unknown, cls = '') => html`<span class="accessory ${cls}" part="accessory" data-accessory=${a.type} ?data-action=${!!a.actionHandler} style=${a.reservedLayoutWidth ? `min-width:${a.reservedLayoutWidth}px` : box ? `min-width:${box};justify-content:center` : ''}
      @click=${(e: Event) => { if (a.actionHandler) { e.stopPropagation(); a.actionHandler(); } }}>${content}</span>`;
  switch (a.type) {
    case 'disclosureIndicator': return wrap(sym('chevron.forward', 14, 'semibold', tint('tertiaryLabel')));
    case 'outlineDisclosure': return wrap(sym('chevron.forward', 14, 'semibold', tint(a.style === 'header' ? 'tint' : 'tint'),
      `transition: transform 0.25s; transform: rotate(${state.expanded ? 90 : 0}deg)`), 'outline');
    case 'checkmark': return wrap(sym('checkmark', 17, 'semibold', tint('tint')));
    case 'detail': return wrap(sym('info.circle', 22, 'regular', tint('tint')));
    case 'delete': return wrap(sym('minus.circle.fill', 22, 'regular', cssColor(a.backgroundColor ?? 'systemRed')));
    case 'insert': return wrap(sym('plus.circle.fill', 22, 'regular', cssColor(a.backgroundColor ?? 'systemGreen')));
    case 'reorder': return wrap(sym('line.3.horizontal', 22, 'light', tint('tertiaryLabel')), 'reorder');
    // UIKit draws the selected circle's checkmark white (215-255 on the tint in the probe), not as a cut-out showing the row: a white disc sits under the symbol's knocked-out check
    case 'multiselect': return wrap(state.selected
      ? html`<span style="position:relative;display:inline-flex"><span style="position:absolute;left:50%;top:50%;width:17px;height:17px;margin:-8.5px 0 0 -8.5px;border-radius:50%;background:#fff"></span>${sym('checkmark.circle.fill', 22, 'regular', cssColor(a.backgroundColor ?? 'tint'))}</span>`
      : sym('circle', 22, 'regular', tint('tertiaryLabel')), 'multiselect');
    // iOS 18: the pop-up accessory draws only its chevrons; the app shows the selection (e.g. as secondaryText).
    case 'popUpMenu': return wrap(sym('chevron.up.chevron.down', 13, 'medium', tint('secondaryLabel')));
    case 'label': return wrap(html`<span style="${fontDeclarations(a.font ?? 'body')};color:${fg ?? cssColor(a.tintColor ?? 'secondaryLabel')}">${a.text}</span>`);
    case 'customView': return wrap(a.view ?? nothing);
  }
}
