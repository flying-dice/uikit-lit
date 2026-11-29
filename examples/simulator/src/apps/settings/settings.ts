/**
 * Settings — the simulator's system Settings app, built with uikit-lit the way a UIKit developer would:
 * a UISplitViewController (list ↔ detail), UINavigationControllers, and UIViewController subclasses that build their
 * content in viewDidLoad and rebuild it when state changes (UIKit: apply a new snapshot).
 */
import { html, nothing, render, type TemplateResult } from 'lit';
import { UIViewController, UISplitViewController, UINavigationController, UICollectionView, UICollectionViewListCell, UISlider, UILabel, UIStackView, NSLayoutConstraint, contentSizeCategories, define, type UIContentSizeCategory } from 'uikit-lit';
import type { SystemSettings, SystemState } from '../../lib/system';
import { settingsIcon, tint } from './icons';

type Cell = TemplateResult;

// ── Cell builders (UIKit: cell registrations + content configurations) ──────────────────────────────────────────

const ICON = 29;

function navCell(text: string, opts: { icon?: string; value?: string; onSelect: (cell: HTMLElement) => void }): Cell {
  return html`<ui-collection-view-list-cell configuration=${opts.value != null ? 'valueCell' : 'cell'} text=${text}
      secondary-text=${opts.value ?? nothing} .image=${opts.icon ?? null} image-corner-radius="7" image-maximum-size=${ICON}
      accessories="disclosureIndicator" @didSelectItem=${(e: CustomEvent) => opts.onSelect(e.detail.cell)}></ui-collection-view-list-cell>`;
}

function toggleCell(text: string, on: boolean, onChange: (on: boolean) => void, icon?: string): Cell {
  return html`<ui-collection-view-list-cell text=${text} .image=${icon ?? null} image-corner-radius="7" image-maximum-size=${ICON} selectable="false">
      <ui-switch slot="accessory" .isOn=${on} @valueChanged=${(e: CustomEvent<{ isOn: boolean }>) => onChange(e.detail.isOn)}></ui-switch>
    </ui-collection-view-list-cell>`;
}

function infoCell(text: string, value: string): Cell {
  return html`<ui-collection-view-list-cell configuration="valueCell" text=${text} secondary-text=${value} selectable="false"></ui-collection-view-list-cell>`;
}

/** A choice row; like UIKit's didSelectItemAt for a checklist, it deselects itself after applying the choice. */
function checkCell(text: string, checked: boolean, onSelect: () => void): Cell {
  return html`<ui-collection-view-list-cell text=${text} accessories=${checked ? 'checkmark' : nothing}
      @didSelectItem=${(e: CustomEvent<{ cell: HTMLElement & { isSelected: boolean } }>) => { onSelect(); e.detail.cell.isSelected = false; }}></ui-collection-view-list-cell>`;
}

function list(...sections: TemplateResult[]): TemplateResult {
  return html`<ui-collection-view list-appearance="insetGrouped" scrolls="false">${sections}</ui-collection-view>`;
}

function section(cells: Cell[], opts: { header?: string; footer?: string } = {}): TemplateResult {
  return html`<ui-list-section header=${opts.header ?? nothing} footer=${opts.footer ?? nothing}>${cells}</ui-list-section>`;
}

/** A list cell with a slider pinned to its layout margins (a UICollectionViewListCell subclass, as a UIKit app writes it). */
class SliderCell extends UICollectionViewListCell {
  readonly slider = new UISlider();
  constructor() {
    super();
    this.isSelectable = false;
    this.slider.translatesAutoresizingMaskIntoConstraints = false;
    this.contentView.addSubview(this.slider);
    const margins = this.contentView.layoutMarginsGuide;
    NSLayoutConstraint.activate([
      this.slider.leadingAnchor.constraint({ equalTo: margins.leadingAnchor }),
      this.slider.trailingAnchor.constraint({ equalTo: margins.trailingAnchor }),
      this.slider.topAnchor.constraint({ equalTo: margins.topAnchor }),
      this.slider.bottomAnchor.constraint({ equalTo: margins.bottomAnchor }),
    ]);
  }
}
define('settings-slider-cell', SliderCell);

// ── Base class ──────────────────────────────────────────────────────────────────────────────────────────────────

abstract class SettingsViewController extends UIViewController {
  #unobserve?: () => void;

  constructor(protected readonly system: SystemSettings, title: string) {
    super();
    this.title = title;
    this.viewBackgroundColor = 'systemGroupedBackground';
  }

  override viewDidLoad() { this.reload(); }

  /** clearsSelectionOnViewWillAppear: a row selected to push a screen deselects when you come back. */
  override viewWillAppear() {
    const list = this.querySelector<UICollectionView>('ui-collection-view');
    list?.selectedCells.forEach((c) => list.deselectItem(c));
  }

  override connectedCallback() {
    super.connectedCallback();
    this.#unobserve ??= this.system.observe(() => this.reload());
  }

  override disconnectedCallback() {
    super.disconnectedCallback();
    this.#unobserve?.();
    this.#unobserve = undefined;
  }

  /** Rebuild the content from the current state. */
  reload() { render(this.body(this.system.state), this); }

  protected abstract body(s: Readonly<SystemState>): TemplateResult;

  protected push(vc: UIViewController) {
    void this.navigationController?.pushViewController(vc);
  }
}

// ── Root list ───────────────────────────────────────────────────────────────────────────────────────────────────

interface Entry { title: string; icon: string; value?: (s: SystemState) => string; make: () => UIViewController; keywords?: string }

class SettingsRootViewController extends SettingsViewController {
  query = '';

  constructor(system: SystemSettings) { super(system, 'Settings'); }

  get entries(): Entry[][] {
    const sys = this.system;
    return [
      [
        { title: 'Wi-Fi', icon: settingsIcon('wifi', tint.blue), value: (s) => (s.airplaneMode || !s.wifi ? 'Off' : 'Home'), make: () => new RadioViewController(sys, 'wifi') },
        { title: 'Bluetooth', icon: settingsIcon('bluetooth', tint.blue), value: (s) => (s.bluetooth ? 'On' : 'Off'), make: () => new RadioViewController(sys, 'bluetooth') },
      ],
      [
        { title: 'General', icon: settingsIcon('gear', tint.gray), make: () => new GeneralViewController(sys), keywords: 'about software update storage' },
        { title: 'Accessibility', icon: settingsIcon('accessibility', tint.blue), make: () => new AccessibilityViewController(sys), keywords: 'bold text larger contrast' },
        { title: 'Display & Brightness', icon: settingsIcon('sun.max', tint.blue), make: () => new DisplayViewController(sys), keywords: 'dark light appearance text size' },
        { title: 'Wallpaper', icon: settingsIcon('photo.on.rectangle', tint.cyan), make: () => new PlaceholderViewController(sys, 'Wallpaper') },
      ],
      [
        { title: 'Privacy & Security', icon: settingsIcon('hand.raised', tint.blue), make: () => new PlaceholderViewController(sys, 'Privacy & Security') },
      ],
      [
        { title: 'Projects', icon: settingsIcon('square.stack.3d.up', tint.indigo), make: () => new PlaceholderViewController(sys, 'Projects') },
      ],
    ];
  }

  /** Expanded, the detail column changes and the row stays selected; collapsed, the detail is pushed. */
  private open(entry: Entry) {
    this.splitViewController?.showDetailViewController(entry.make());
  }

  private row(e: Entry, s: SystemState): Cell {
    return navCell(e.title, { icon: e.icon, value: e.value?.(s), onSelect: () => this.open(e) });
  }

  protected body(s: Readonly<SystemState>): TemplateResult {
    const search = html`<ui-search-bar slot="search" placeholder="Search" .text=${this.query}
      @textDidChange=${(e: CustomEvent<{ text: string }>) => { this.query = e.detail.text; this.reload(); }}></ui-search-bar>`;
    const q = this.query.trim().toLowerCase();
    if (q) {
      const hits = this.entries.flat().filter((e) => `${e.title} ${e.keywords ?? ''}`.toLowerCase().includes(q));
      return html`${search}${hits.length
        ? list(section(hits.map((e) => this.row(e, s))))
        : html`<ui-content-unavailable-view image="magnifyingglass" text="No Results" secondary-text=${`No results for “${this.query}”`}></ui-content-unavailable-view>`}`;
    }
    const [radios, ...rest] = this.entries;
    return html`${search}${list(
      section([html`<ui-collection-view-list-cell configuration="subtitleCell" text="Alex Morgan" secondary-text="Account, Sync & Backup"
          image="person.crop.circle" image-tint-color="systemGray" accessories="disclosureIndicator"
          @didSelectItem=${() => this.open({ title: 'Account', icon: '', make: () => new PlaceholderViewController(this.system, 'Account') })}></ui-collection-view-list-cell>`]),
      section([
        toggleCell('Airplane Mode', s.airplaneMode, (on) => this.system.update({ airplaneMode: on }), settingsIcon('airplane', tint.orange)),
        ...radios.map((e) => this.row(e, s)),
      ]),
      ...rest.map((group) => section(group.map((e) => this.row(e, s)))),
    )}`;
  }
}

// ── Detail screens ──────────────────────────────────────────────────────────────────────────────────────────────

class RadioViewController extends SettingsViewController {
  constructor(system: SystemSettings, private readonly kind: 'wifi' | 'bluetooth') { super(system, kind === 'wifi' ? 'Wi-Fi' : 'Bluetooth'); }

  protected body(s: Readonly<SystemState>): TemplateResult {
    const on = this.kind === 'wifi' ? s.wifi && !s.airplaneMode : s.bluetooth;
    const label = this.kind === 'wifi' ? 'Wi-Fi' : 'Bluetooth';
    const set = (v: boolean) => this.system.update(this.kind === 'wifi' ? { wifi: v, airplaneMode: v ? false : s.airplaneMode } : { bluetooth: v });
    const devices = this.kind === 'wifi' ? ['Home', 'Studio 5G', 'Café Guest'] : ['Keyboard', 'Headphones'];
    return list(
      section([toggleCell(label, on, set)], { footer: this.kind === 'bluetooth' ? `This device is discoverable as “${s.deviceName}” while Bluetooth Settings is open.` : undefined }),
      ...(on ? [section(devices.map((d, i) => i === 0 && this.kind === 'wifi'
        ? html`<ui-collection-view-list-cell text=${d} accessories="checkmark detail" selectable="false"></ui-collection-view-list-cell>`
        : html`<ui-collection-view-list-cell text=${d} accessories=${this.kind === 'wifi' ? 'detail' : 'label:Not Connected detail'} selectable="false"></ui-collection-view-list-cell>`),
        { header: this.kind === 'wifi' ? 'Networks' : 'My Devices' })] : []),
    );
  }
}

class GeneralViewController extends SettingsViewController {
  constructor(system: SystemSettings) { super(system, 'General'); }

  protected body(): TemplateResult {
    const sys = this.system;
    return list(
      section([
        navCell('About', { onSelect: () => this.push(new AboutViewController(sys)) }),
        navCell('Software Update', { onSelect: () => this.push(new SoftwareUpdateViewController(sys)) }),
      ]),
      section([
        navCell('Storage', { onSelect: () => this.push(new PlaceholderViewController(sys, 'Storage')) }),
      ]),
      section([
        navCell('Date & Time', { onSelect: () => this.push(new PlaceholderViewController(sys, 'Date & Time')) }),
        navCell('Keyboard', { onSelect: () => this.push(new PlaceholderViewController(sys, 'Keyboard')) }),
        navCell('Language & Region', { onSelect: () => this.push(new PlaceholderViewController(sys, 'Language & Region')) }),
      ]),
    );
  }
}

class AboutViewController extends SettingsViewController {
  constructor(system: SystemSettings) { super(system, 'About'); }

  protected body(s: Readonly<SystemState>): TemplateResult {
    const pad = s.device.startsWith('iPad');
    return list(
      section([
        infoCell('Name', s.deviceName),
        infoCell(pad ? 'iPadOS Version' : 'iOS Version', '18.6'),
        infoCell('Model Name', s.device),
        infoCell('Kit', 'uikit-lit 0.1.0'),
      ]),
      section([infoCell('Capacity', '256 GB'), infoCell('Available', '201.4 GB')]),
    );
  }
}

class SoftwareUpdateViewController extends SettingsViewController {
  constructor(system: SystemSettings) { super(system, 'Software Update'); }

  protected body(s: Readonly<SystemState>): TemplateResult {
    const os = s.device.startsWith('iPad') ? 'iPadOS' : 'iOS';
    return html`<ui-content-unavailable-view image="arrow.triangle.2.circlepath" text=${`${os} 18.6`}
      secondary-text=${`${os} is up to date`}></ui-content-unavailable-view>`;
  }
}

class DisplayViewController extends SettingsViewController {
  private readonly brightnessCell = new SliderCell();
  constructor(system: SystemSettings) {
    super(system, 'Display & Brightness');
    const slider = this.brightnessCell.slider;
    slider.value = 0.7; slider.minimumValueImage = 'sun.min'; slider.maximumValueImage = 'sun.max';
  }

  protected body(s: Readonly<SystemState>): TemplateResult {
    const sys = this.system;
    return list(
      section([
        checkCell('Light', s.appearance === 'light', () => sys.update({ appearance: 'light' })),
        checkCell('Dark', s.appearance === 'dark', () => sys.update({ appearance: 'dark' })),
      ], { header: 'Appearance' }),
      section([
        navCell('Text Size', { onSelect: () => this.push(new TextSizeViewController(sys, false)) }),
        toggleCell('Bold Text', s.boldText, (on) => sys.update({ boldText: on })),
      ], { header: 'Text' }),
      section([
        html`${this.brightnessCell}`,
      ], { header: 'Brightness' }),
    );
  }
}

class AccessibilityViewController extends SettingsViewController {
  constructor(system: SystemSettings) { super(system, 'Accessibility'); }

  protected body(): TemplateResult {
    const sys = this.system;
    return list(
      section([
        navCell('Display & Text Size', { icon: settingsIcon('textformat.size', tint.blue), onSelect: () => this.push(new DisplayTextSizeViewController(sys)) }),
      ], { header: 'Vision' }),
    );
  }
}

class DisplayTextSizeViewController extends SettingsViewController {
  constructor(system: SystemSettings) { super(system, 'Display & Text Size'); }

  protected body(s: Readonly<SystemState>): TemplateResult {
    const sys = this.system;
    return list(
      section([
        toggleCell('Bold Text', s.boldText, (on) => sys.update({ boldText: on })),
        navCell('Larger Text', { value: s.contentSizeCategory.startsWith('accessibility') ? 'On' : 'Off', onSelect: () => this.push(new TextSizeViewController(sys, true)) }),
      ]),
      section([toggleCell('Increase Contrast', s.increaseContrast, (on) => sys.update({ increaseContrast: on }))],
        { footer: 'Increase color contrast between app foreground and background colors.' }),
    );
  }
}

/** Text Size (Display & Brightness) and Larger Text (Accessibility): a stepped slider over content size categories. */
class TextSizeViewController extends SettingsViewController {
  allowsAccessibilitySizes: boolean;
  private readonly sizeCell = new SliderCell();
  /** The explanation above the slider: a centred label inside the list's margins (a stack view's layout margins). */
  private readonly sample = new UIStackView();

  constructor(system: SystemSettings, private readonly accessibility: boolean) {
    super(system, accessibility ? 'Larger Text' : 'Text Size');
    this.allowsAccessibilitySizes = accessibility && system.state.contentSizeCategory.startsWith('accessibility');
    const label = new UILabel();
    label.text = 'Apps that support Dynamic Type will adjust to your preferred reading size below.';
    label.font = 'body'; label.textAlignment = 'center'; label.numberOfLines = 0;
    this.sample.axis = 'vertical';
    this.sample.isLayoutMarginsRelativeArrangement = true;
    this.sample.directionalLayoutMargins = { top: 20, leading: 20, bottom: 12, trailing: 20 };
    this.sample.addArrangedSubview(label);
    const slider = this.sizeCell.slider;
    slider.minimumValue = 0; slider.minimumValueImage = 'textformat.size.smaller'; slider.maximumValueImage = 'textformat.size.larger';
    slider.addEventListener('valueChanged', (e) => {
      const next = this.steps[Math.round((e as CustomEvent<{ value: number }>).detail.value)];
      if (next !== this.system.state.contentSizeCategory) this.system.update({ contentSizeCategory: next });
    });
  }

  private get steps(): readonly UIContentSizeCategory[] {
    return (this.allowsAccessibilitySizes ? contentSizeCategories : contentSizeCategories.filter((c) => !c.startsWith('accessibility'))) as readonly UIContentSizeCategory[];
  }

  protected body(s: Readonly<SystemState>): TemplateResult {
    const steps = this.steps;
    const slider = this.sizeCell.slider;
    slider.maximumValue = steps.length - 1;
    slider.value = Math.max(0, steps.indexOf(s.contentSizeCategory));
    return html`
      ${this.accessibility ? list(section([toggleCell('Larger Accessibility Sizes', this.allowsAccessibilitySizes, (on) => {
        this.allowsAccessibilitySizes = on;
        if (!on && s.contentSizeCategory.startsWith('accessibility')) this.system.update({ contentSizeCategory: 'extraExtraExtraLarge' });
        else this.reload();
      })])) : nothing}
      ${this.sample}
      ${list(section([html`${this.sizeCell}`]))}`;
  }
}

class PlaceholderViewController extends SettingsViewController {
  protected body(): TemplateResult {
    return html`<ui-content-unavailable-view image="gear" text=${this.title} secondary-text="This pane is a placeholder in the simulator."></ui-content-unavailable-view>`;
  }
}

define('settings-root-view-controller', SettingsRootViewController);
define('settings-radio-view-controller', RadioViewController);
define('settings-general-view-controller', GeneralViewController);
define('settings-about-view-controller', AboutViewController);
define('settings-software-update-view-controller', SoftwareUpdateViewController);
define('settings-display-view-controller', DisplayViewController);
define('settings-accessibility-view-controller', AccessibilityViewController);
define('settings-display-text-size-view-controller', DisplayTextSizeViewController);
define('settings-text-size-view-controller', TextSizeViewController);
define('settings-placeholder-view-controller', PlaceholderViewController);

// ── App root ────────────────────────────────────────────────────────────────────────────────────────────────────

/** UISplitViewController: settings list in the primary column, the selected pane in the secondary column. */
export function createSettingsApp(system: SystemSettings): HTMLElement {
  const split = document.createElement('ui-split-view-controller') as UISplitViewController;
  split.setAttribute('split-style', 'doubleColumn');
  split.preferredDisplayMode = 'oneBesideSecondary';
  split.preferredSplitBehavior = 'tile';

  const primary = document.createElement('ui-navigation-controller') as UINavigationController;
  primary.slot = 'primary';
  primary.prefersLargeTitles = true;
  primary.append(new SettingsRootViewController(system));

  const secondary = document.createElement('ui-navigation-controller') as UINavigationController;
  secondary.slot = 'secondary';
  secondary.append(new GeneralViewController(system));

  split.append(primary, secondary);
  return split;
}
