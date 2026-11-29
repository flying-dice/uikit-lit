import { html, render, nothing } from 'lit';
import '../src/index.js';
// The real iOS fonts (and symbols) where extracted locally (apple-assets/, git-ignored); otherwise the open fallback.
import.meta.glob('../apple-assets/*.register.ts', { eager: true });
import fidelity from './fidelity.json';
import {
  colorNames, colorVar, textStyles, metricsProvenance, blurEffectStyles,
  menu, action, UIButtonConfiguration,
} from '../src/index.js';

const state = { dark: false, idiom: 'pad' as 'pad' | 'phone' };

const systemColors = colorNames.filter((n) => n.startsWith('system') && !n.includes('Background') && !n.includes('Fill'));
const semantic = colorNames.filter((n) => !systemColors.includes(n) && !['black', 'darkGray', 'lightGray', 'white', 'gray', 'red', 'green', 'blue', 'cyan', 'yellow', 'magenta', 'orange', 'purple', 'brown', 'clear'].includes(n));

const sampleMenu = () => menu({
  children: [
    menu({ options: ['displayInline'], children: [
      action({ title: 'Copy', image: 'doc.on.doc' }),
      action({ title: 'Share', image: 'square.and.arrow.up' }),
    ] }),
    menu({ options: ['displayInline', 'singleSelection'], children: [
      action({ title: 'Sort by Name', state: 'on' }),
      action({ title: 'Sort by Date' }),
    ] }),
    menu({ title: 'More', children: [action({ title: 'Rename', image: 'pencil' }), action({ title: 'Duplicate' })] }),
    action({ title: 'Delete', image: 'trash', attributes: ['destructive'] }),
  ],
});

const present = (sel: string) => (e: Event) => {
  const win = (e.target as HTMLElement).closest('ui-window') ?? document;
  (win.querySelector(sel) as any)?.present();
};

function foundations() {
  return html`
  <h2>Foundations <small>tokens</small></h2>
  <p class="lead">Every UIColor from UIInterface.h, resolved through the trait collection (style × contrast × level). Dynamic Type follows the content size category; line heights are UIFont.lineHeight, which is what UILabel lays out with.</p>
  <div class="grid">
    <div class="card"><h3>System colors</h3><div class="swatches">${systemColors.map((n) => html`<span class="swatch"><i style="background:var(${colorVar(n)})"></i>${n}</span>`)}</div></div>
    <div class="card" style="grid-column: span 2"><h3>Semantic colors</h3><div class="swatches" style="grid-template-columns: repeat(auto-fill, minmax(260px, 1fr))">${semantic.map((n) => html`<span class="swatch"><i style="background:var(${colorVar(n)})"></i>${n}</span>`)}</div></div>
    <div class="card"><h3>UIFont.TextStyle</h3>${textStyles.map((s) => html`<ui-label font=${s} text=${s}></ui-label>`)}
      <ui-label font="body.emphasized" text="body + traitBold"></ui-label></div>
    <div class="card"><h3>UIBlurEffect.Style</h3>
      <div style="position:relative;border-radius:12px;overflow:hidden;padding:12px;display:grid;grid-template-columns:1fr 1fr;gap:8px;background:conic-gradient(from 40deg,#ff375f,#ffd60a,#30d158,#0a84ff,#bf5af2,#ff375f)">
        ${blurEffectStyles.filter((s) => s.startsWith('system') && !s.endsWith('Light') && !s.endsWith('Dark')).map((s) => html`
          <ui-visual-effect-view effect=${s} style="border-radius:10px;overflow:hidden"><div style="padding:14px 10px;font-size:12px">${s.replace('system', '').replace('Material', '') || 'Material'}</div></ui-visual-effect-view>`)}
      </div></div>
  </div>`;
}

function atoms() {
  const styles = ['filled', 'tinted', 'gray', 'plain'] as const;
  const sizes = ['mini', 'small', 'medium', 'large'] as const;
  return html`
  <h2>Atoms <small>UIKit leaf views & controls</small></h2>
  <div class="grid">
    <div class="card" style="grid-column: span 2"><h3>UIButton.Configuration — style × buttonSize</h3>
      ${styles.map((st) => html`<div class="row">${sizes.map((sz) => html`<ui-button configuration=${st} title=${sz} button-size=${sz}></ui-button>`)}</div>`)}
      <div class="row">
        <ui-button configuration="filled" title="Capsule" corner-style="capsule"></ui-button>
        <ui-button configuration="filled" title="Image" image="star.fill"></ui-button>
        <ui-button configuration="filled" title="Title" subtitle="Subtitle"></ui-button>
        <ui-button configuration="tinted" title="Top" image="heart.fill" image-placement="top"></ui-button>
        <ui-button configuration="filled" title="Loading" shows-activity-indicator></ui-button>
        <ui-button configuration="filled" title="Disabled" disabled></ui-button>
        <ui-button configuration="plain" title="Destructive" button-role="destructive"></ui-button>
      </div>
      <div class="row">
        <ui-button title="System button"></ui-button>
        <ui-button button-type="close"></ui-button>
        <ui-button button-type="detailDisclosure"></ui-button>
        <ui-button button-type="contactAdd"></ui-button>
        <ui-button configuration="gray" title="Pull-down" .menu=${sampleMenu()} shows-menu-as-primary-action indicator="popup"></ui-button>
      </div></div>
    <div class="card"><h3>UISwitch</h3><div class="row"><ui-switch on></ui-switch><ui-switch></ui-switch><ui-switch on on-tint-color="systemBlue"></ui-switch><ui-switch on disabled></ui-switch></div></div>
    <div class="card"><h3>UISlider</h3><ui-slider value="0.35"></ui-slider><ui-slider value="0.7" minimum-value-image="speaker.fill" maximum-value-image="speaker.wave.3.fill" minimum-track-tint-color="systemOrange"></ui-slider></div>
    <div class="card"><h3>UIStepper</h3><div class="row"><ui-stepper value="2"></ui-stepper><ui-stepper value="0"></ui-stepper></div></div>
    <div class="card"><h3>UISegmentedControl</h3><ui-segmented-control items="Day,Week,Month,Year" selected-segment-index="1"></ui-segmented-control>
      <ui-segmented-control items="List,Grid" selected-segment-index="0" style="width:180px"></ui-segmented-control></div>
    <div class="card"><h3>UIProgressView · UIActivityIndicatorView</h3><ui-progress-view progress="0.6"></ui-progress-view><ui-progress-view progress="0.3" progress-view-style="bar"></ui-progress-view>
      <div class="row"><ui-activity-indicator-view></ui-activity-indicator-view><ui-activity-indicator-view indicator-style="large"></ui-activity-indicator-view></div></div>
    <div class="card"><h3>UIPageControl</h3><ui-page-control number-of-pages="5" current-page="1"></ui-page-control>
      <div style="background:linear-gradient(135deg,#5e5ce6,#bf5af2);border-radius:12px;padding:12px;display:flex;justify-content:center"><ui-page-control number-of-pages="7" current-page="3" background-style="prominent"></ui-page-control></div></div>
    <div class="card"><h3>UITextField · UISearchTextField</h3><ui-text-field border-style="roundedRect" placeholder="Rounded rect"></ui-text-field>
      <ui-text-field border-style="roundedRect" placeholder="Clear button" clear-button-mode="always" .text=${'Editable text'}></ui-text-field><ui-search-text-field></ui-search-text-field></div>
    <div class="card"><h3>UIImageView (SF Symbol stand-ins)</h3><div class="row">${['house.fill', 'star.fill', 'heart.fill', 'gear', 'folder', 'person.crop.circle', 'bell', 'trash', 'square.and.arrow.up', 'magnifyingglass', 'calendar', 'photo'].map((n) => html`<ui-image-view image=${n} point-size="22"></ui-image-view>`)}</div>
      <div class="row">${(['ultraLight', 'light', 'regular', 'semibold', 'bold', 'black'] as const).map((w) => html`<ui-image-view image="checkmark" point-size="22" symbol-weight=${w} tint-color="label"></ui-image-view>`)}</div></div>
  </div>`;
}

function molecules() {
  return html`
  <h2>Molecules <small>configurations & composed views</small></h2>
  <div class="grid">
    <div class="card" style="padding:0;overflow:hidden"><ui-collection-view list-appearance="insetGrouped" scrolls="false" style="padding-bottom:0">
      <ui-list-section header="UIListContentConfiguration">
        <ui-collection-view-list-cell configuration="cell" text="cell()" accessories="disclosureIndicator"></ui-collection-view-list-cell>
        <ui-collection-view-list-cell configuration="valueCell" text="valueCell()" secondary-text="Value" accessories="disclosureIndicator"></ui-collection-view-list-cell>
        <ui-collection-view-list-cell configuration="subtitleCell" text="subtitleCell()" secondary-text="Secondary text" image="star.fill"></ui-collection-view-list-cell>
        <ui-collection-view-list-cell text="checkmark" accessories="checkmark"></ui-collection-view-list-cell>
        <ui-collection-view-list-cell text="detail" accessories="detail"></ui-collection-view-list-cell>
      </ui-list-section></ui-collection-view></div>
    <div class="card" style="padding:0;overflow:hidden"><ui-collection-view list-appearance="insetGrouped" scrolls="false" editing allows-multiple-selection-during-editing>
      <ui-list-section header="Editing accessories">
        <ui-collection-view-list-cell text="delete + reorder" accessories="delete reorder"></ui-collection-view-list-cell>
        <ui-collection-view-list-cell text="insert" accessories="insert"></ui-collection-view-list-cell>
        <ui-collection-view-list-cell text="multiselect" accessories="multiselect" selected></ui-collection-view-list-cell>
        <ui-collection-view-list-cell text="multiselect" accessories="multiselect"></ui-collection-view-list-cell>
      </ui-list-section></ui-collection-view></div>
    <div class="card"><h3>UISearchBar</h3><ui-search-bar style="padding-inline:0"></ui-search-bar><ui-search-bar shows-cancel-button shows-scope-bar scope-button-titles="All,Mail,Messages" style="padding-inline:0"></ui-search-bar></div>
    <div class="card"><h3>UIBarButtonItem</h3><div class="row" style="height:44px">
      <ui-bar-button-item system-item="cancel"></ui-bar-button-item><ui-bar-button-item system-item="done"></ui-bar-button-item>
      <ui-bar-button-item system-item="add"></ui-bar-button-item><ui-bar-button-item system-item="action"></ui-bar-button-item>
      <ui-bar-button-item system-item="compose"></ui-bar-button-item><ui-bar-button-item image="ellipsis.circle" .menu=${sampleMenu()}></ui-bar-button-item></div></div>
    <div class="card"><h3>UIContentUnavailableView</h3><ui-content-unavailable-view image="star" text="No Favorites" secondary-text="Items you favorite appear here." button-title="Browse"></ui-content-unavailable-view></div>
  </div>`;
}

function organisms() {
  return html`
  <h2>Organisms <small>bars, lists, presentations</small></h2>
  <div class="grid">
    <div class="card" style="padding:0;overflow:hidden;grid-column:span 2;gap:0">
      <ui-navigation-bar title="Standard"><ui-bar-button-item slot="leading" system-item="edit"></ui-bar-button-item><ui-bar-button-item slot="trailing" system-item="add"></ui-bar-button-item></ui-navigation-bar>
      <ui-navigation-bar title="Detail" back-button-title="Settings"><ui-bar-button-item slot="trailing" system-item="done"></ui-bar-button-item></ui-navigation-bar>
      <ui-navigation-bar title="Large Title" prefers-large-titles><ui-bar-button-item slot="trailing" image="ellipsis.circle"></ui-bar-button-item></ui-navigation-bar>
      <ui-toolbar bar-position="any"><ui-bar-button-item system-item="trash"></ui-bar-button-item><ui-bar-button-item system-item="flexibleSpace"></ui-bar-button-item>
        <ui-bar-button-item system-item="action"></ui-bar-button-item><ui-bar-button-item system-item="flexibleSpace"></ui-bar-button-item><ui-bar-button-item system-item="compose"></ui-bar-button-item></ui-toolbar>
    </div>
    <div class="card" style="gap:16px"><h3>UITabBar (phone)</h3>
      <ui-view .traitOverrides=${{ userInterfaceIdiom: 'phone', verticalSizeClass: 'regular' }}><ui-tab-bar selected-index="0" style="--ui-safe-area-bottom:0px">
        <ui-tab-bar-item title="Home" image="house.fill"></ui-tab-bar-item><ui-tab-bar-item title="Search" image="magnifyingglass"></ui-tab-bar-item>
        <ui-tab-bar-item title="Library" image="folder.fill" badge-value="3"></ui-tab-bar-item><ui-tab-bar-item title="Settings" image="gear"></ui-tab-bar-item></ui-tab-bar></ui-view>
    </div>
    <div class="card" style="grid-column: 1 / -1"><h3>Floating tab bar (iPadOS 18, regular width)</h3>
      <ui-floating-tab-bar shows-sidebar-button .tabs=${[{ identifier: 'a', title: 'Home' }, { identifier: 'b', title: 'Browse' }, { identifier: 'c', title: 'Library' }]} selected-identifier="a"></ui-floating-tab-bar>
    </div>
    ${(['insetGrouped', 'grouped', 'plain'] as const).map((a) => html`<div class="card" style="padding:0;overflow:hidden"><ui-collection-view list-appearance=${a} scrolls="false">
      <ui-list-section header=${a} footer="Section footer text.">
        <ui-collection-view-list-cell text="Wi-Fi" image="wifi" accessories="label:Home disclosureIndicator"></ui-collection-view-list-cell>
        <ui-collection-view-list-cell text="Notifications" image="bell.fill" accessories="disclosureIndicator"></ui-collection-view-list-cell>
        <ui-collection-view-list-cell text="Airplane Mode"><ui-switch slot="accessory"></ui-switch></ui-collection-view-list-cell>
      </ui-list-section></ui-collection-view></div>`)}
    <div class="card" style="padding:0;overflow:hidden"><ui-collection-view list-appearance="sidebar" scrolls="false" style="padding:8px 0">
      <ui-list-section><ui-collection-view-list-cell text="Listen Now" image="music.note" selected></ui-collection-view-list-cell>
        <ui-collection-view-list-cell text="Browse" image="square.grid.2x2"></ui-collection-view-list-cell></ui-list-section>
      <ui-list-section header="Library" collapsible><ui-collection-view-list-cell text="Recently Added" image="clock"></ui-collection-view-list-cell>
        <ui-collection-view-list-cell text="Artists" image="person"></ui-collection-view-list-cell></ui-list-section></ui-collection-view></div>
  </div>`;
}

function phoneDemo() {
  return html`<ui-window device="iPhone 16 Pro" bezel>
    <ui-tab-bar-controller>
      <ui-tab identifier="settings" title="Settings" image="gear">
        <ui-navigation-controller prefers-large-titles>
          <ui-view-controller title="Settings" view-background-color="systemGroupedBackground">
            <ui-search-bar slot="search"></ui-search-bar>
            <ui-collection-view list-appearance="insetGrouped" scrolls="false">
              <ui-list-section>
                <ui-collection-view-list-cell text="Airplane Mode" image="arrow.up"><ui-switch slot="accessory"></ui-switch></ui-collection-view-list-cell>
                <ui-collection-view-list-cell text="Wi-Fi" image="wifi" accessories="label:Home disclosureIndicator" data-push="Wi-Fi"></ui-collection-view-list-cell>
                <ui-collection-view-list-cell text="Notifications" image="bell.fill" accessories="disclosureIndicator" data-push="Notifications"></ui-collection-view-list-cell>
              </ui-list-section>
              <ui-list-section header="Demos">
                <ui-collection-view-list-cell text="Show Alert" image="info.circle" @didSelectItem=${(e: Event) => { present('ui-alert-controller#a1')(e); (e.target as any).isSelected = false; }}></ui-collection-view-list-cell>
                <ui-collection-view-list-cell text="Show Action Sheet" image="list.bullet" @didSelectItem=${(e: Event) => { present('ui-alert-controller#s1')(e); (e.target as any).isSelected = false; }}></ui-collection-view-list-cell>
                <ui-collection-view-list-cell text="Show Sheet" image="square.and.arrow.up" @didSelectItem=${(e: Event) => { present('ui-sheet#sh1')(e); (e.target as any).isSelected = false; }}></ui-collection-view-list-cell>
              </ui-list-section>
            </ui-collection-view>
          </ui-view-controller>
        </ui-navigation-controller>
      </ui-tab>
      <ui-tab identifier="library" title="Library" image="folder.fill" badge-value="2">
        <ui-navigation-controller><ui-view-controller title="Library"><ui-content-unavailable-view image="folder" text="No Files" secondary-text="Files you add appear here." style="height:500px"></ui-content-unavailable-view></ui-view-controller></ui-navigation-controller>
      </ui-tab>
      <ui-search-tab><ui-navigation-controller><ui-view-controller title="Search"></ui-view-controller></ui-navigation-controller></ui-search-tab>
    </ui-tab-bar-controller>
    <ui-alert-controller id="a1" title="Allow Notifications?" message="Notifications may include alerts, sounds and icon badges.">
      <ui-alert-action title="Don’t Allow" action-style="cancel"></ui-alert-action><ui-alert-action title="Allow"></ui-alert-action></ui-alert-controller>
    <ui-alert-controller id="s1" preferred-style="actionSheet" title="Delete Photo?" message="This photo will be deleted from all your devices.">
      <ui-alert-action title="Delete Photo" action-style="destructive"></ui-alert-action><ui-alert-action title="Cancel" action-style="cancel"></ui-alert-action></ui-alert-controller>
    <ui-sheet id="sh1" detents="medium,large" prefers-grabber-visible>
      <ui-navigation-controller><ui-view-controller title="Sheet"><ui-bar-button-item slot="trailing-items" system-item="done" onclick="this.closest('ui-sheet').dismiss()"></ui-bar-button-item>
        <ui-collection-view list-appearance="insetGrouped" scrolls="false"><ui-list-section><ui-collection-view-list-cell text="Elevated trait collection"></ui-collection-view-list-cell></ui-list-section></ui-collection-view>
      </ui-view-controller></ui-navigation-controller></ui-sheet>
  </ui-window>`;
}

function padTabDemo() {
  return html`<ui-window device="iPad Pro 11-inch (M4)" orientation="landscape" bezel>
    <ui-tab-bar-controller mode="tabSidebar">
      <ui-tab identifier="watch" title="Watch Now" image="house">
        <ui-navigation-controller prefers-large-titles><ui-view-controller title="Watch Now">
          <ui-bar-button-item slot="trailing-items" image="person.crop.circle"></ui-bar-button-item>
          <div style="padding:8px 24px;display:grid;grid-template-columns:repeat(3,1fr);gap:20px">
            ${[0, 1, 2, 3, 4, 5].map((i) => html`<div style="aspect-ratio:16/9;border-radius:12px;background:linear-gradient(${i * 60}deg,var(--ui-color-system-indigo),var(--ui-color-system-pink))"></div>`)}
          </div></ui-view-controller></ui-navigation-controller>
      </ui-tab>
      <ui-tab identifier="library" title="Library" image="square.grid.2x2"><ui-navigation-controller prefers-large-titles><ui-view-controller title="Library"></ui-view-controller></ui-navigation-controller></ui-tab>
      <ui-search-tab><ui-navigation-controller><ui-view-controller title="Search"></ui-view-controller></ui-navigation-controller></ui-search-tab>
      <ui-tab-group identifier="collections" title="Collections">
        <ui-tab identifier="movies" title="Movies" image="photo"><ui-navigation-controller prefers-large-titles><ui-view-controller title="Movies"></ui-view-controller></ui-navigation-controller></ui-tab>
        <ui-tab identifier="shows" title="TV Shows" image="calendar"><ui-navigation-controller prefers-large-titles><ui-view-controller title="TV Shows"></ui-view-controller></ui-navigation-controller></ui-tab>
      </ui-tab-group>
    </ui-tab-bar-controller>
  </ui-window>`;
}

function padSplitDemo() {
  return html`<ui-window device="iPad Pro 11-inch (M4)" orientation="landscape" bezel>
    <ui-split-view-controller split-style="doubleColumn">
      <ui-navigation-controller slot="primary" prefers-large-titles>
        <ui-view-controller title="Settings" view-background-color="secondarySystemBackground">
          <ui-search-bar slot="search"></ui-search-bar>
          <ui-collection-view list-appearance="sidebar" scrolls="false">
            <ui-list-section><ui-collection-view-list-cell text="Wi-Fi" image="wifi" accessories="label:Home"></ui-collection-view-list-cell>
              <ui-collection-view-list-cell text="Notifications" image="bell.fill"></ui-collection-view-list-cell></ui-list-section>
            <ui-list-section><ui-collection-view-list-cell text="General" image="gear" selected></ui-collection-view-list-cell>
              <ui-collection-view-list-cell text="Accessibility" image="person.crop.circle"></ui-collection-view-list-cell>
              <ui-collection-view-list-cell text="Photos" image="photo"></ui-collection-view-list-cell></ui-list-section>
          </ui-collection-view></ui-view-controller></ui-navigation-controller>
      <ui-navigation-controller slot="secondary">
        <ui-view-controller title="General" view-background-color="systemGroupedBackground">
          <ui-bar-button-item slot="trailing-items" image="ellipsis.circle" .menu=${sampleMenu()}></ui-bar-button-item>
          <ui-collection-view list-appearance="insetGrouped" scrolls="false">
            <ui-list-section><ui-collection-view-list-cell text="About" accessories="disclosureIndicator"></ui-collection-view-list-cell>
              <ui-collection-view-list-cell text="Software Update" accessories="disclosureIndicator"></ui-collection-view-list-cell></ui-list-section>
            <ui-list-section header="Storage" footer="Manage storage used by apps and system data on this iPad.">
              <ui-collection-view-list-cell configuration="valueCell" text="iPad Storage" secondary-text="128 GB" accessories="disclosureIndicator"></ui-collection-view-list-cell>
              <ui-collection-view-list-cell text="Background App Refresh" accessories="disclosureIndicator"></ui-collection-view-list-cell></ui-list-section>
            <ui-list-section header="Display"><ui-collection-view-list-cell text="Dark Mode"><ui-switch slot="accessory"></ui-switch></ui-collection-view-list-cell>
              <ui-collection-view-list-cell text="Brightness"><ui-slider slot="accessory" value="0.6" style="width:240px"></ui-slider></ui-collection-view-list-cell></ui-list-section>
          </ui-collection-view></ui-view-controller></ui-navigation-controller>
    </ui-split-view-controller>
  </ui-window>`;
}

function templates() {
  const pad = state.idiom === 'pad';
  return html`
  <h2>Templates <small>layouts: UIWindow · UINavigationController · UISplitViewController · UITabBarController</small></h2>
  <p class="lead">Full device windows. Tap rows, use the back button or swipe from the left edge, toggle the sidebar, open menus. Presentations are scoped to their window and switch to the elevated trait level.</p>
  <div class="devices">
    ${pad ? html`<div class="device-wrap"><div style="zoom:0.62">${padSplitDemo()}</div></div><div class="device-wrap"><div style="zoom:0.62">${padTabDemo()}</div></div>`
      : html`<div class="device-wrap"><div style="zoom:0.85">${phoneDemo()}</div></div>`}
  </div>`;
}

function provenance() {
  const p = metricsProvenance(state.idiom);
  const rows = Object.entries(p);
  const probed = rows.filter(([, v]) => v.source.startsWith('probe')).length;
  return html`<h2>Provenance <small>${state.idiom}</small></h2>
  <p class="lead">${probed} of ${rows.length} metrics come from the UIKit probe; the rest are provisional and tagged with their source. The probe workflow regenerates <code>src/tokens/generated/*</code>.</p>
  <div class="card"><table class="prov">${rows.map(([k, v]) => html`<tr><td>${k}</td><td>${v.value}</td><td><span class="tag ${v.source.startsWith('probe') ? 'probe' : v.source.startsWith('EST') ? 'est' : ''}">${v.source}</span></td></tr>`)}</table></div>`;
}

type FidelityRow = { engine: 'webkit' | 'chromium'; material: boolean; light: number | null; dark: number | null; webkit: [number | null, number | null]; chromium: [number | null, number | null] | null; maxDelta: number | null };
function fidelityReport() {
  const data = fidelity as { source?: string; sha?: string; pad?: Record<string, FidelityRow>; phone?: Record<string, FidelityRow> };
  const rows = Object.entries(data[state.idiom] ?? {}).sort((a, b) => (b[1].light ?? 0) - (a[1].light ?? 0));
  if (!rows.length) return nothing;
  const vals = rows.map(([, r]) => r.light).filter((v): v is number => v != null).sort((a, b) => a - b);
  const median = vals[Math.floor(vals.length / 2)];
  const under1 = vals.filter((v) => v <= 1).length;
  const cls = (v: number | null) => (v == null ? '' : v <= 1 ? 'probe' : v <= 3 ? '' : 'est');
  const pct = (v: number | null) => (v == null ? '–' : `${v}%`);
  return html`<h2>Fidelity <small>uikit-lit vs UIKit · ${state.idiom}</small></h2>
  <p class="lead">Pixel mismatch between each UIKit fixture (iOS ${data.source ?? '18'} simulator) and the same fixture rendered by uikit-lit on the same macOS runner, light and dark,
    plus the largest text-anchor offset in points. ${rows.length} fixtures · median ${median}% · ${under1} at or under 1%.
    Fixtures with a UIKit material are scored in Chrome, because Playwright's headless WebKit screenshots don't render <code>backdrop-filter</code>.
    ${data.sha ? html`Source <code>${data.sha.slice(0, 7)}</code>.` : nothing}</p>
  <div class="card"><table class="prov"><tr><td><b>fixture</b></td><td><b>light</b></td><td><b>dark</b></td><td><b>max text Δ</b></td><td><b>engine</b></td></tr>
  ${rows.map(([k, r]) => html`<tr><td>${k}</td><td><span class="tag ${cls(r.light)}">${pct(r.light)}</span></td><td><span class="tag ${cls(r.dark)}">${pct(r.dark)}</span></td>
    <td>${r.maxDelta == null ? '–' : `${r.maxDelta} pt`}</td><td>${r.engine === 'chromium' ? 'Chrome (material)' : 'WebKit'}</td></tr>`)}</table></div>`;
}

function app() {
  return html`<ui-view override-user-interface-style=${state.dark ? 'dark' : 'light'} .traitOverrides=${{ userInterfaceIdiom: state.idiom }}
      style="display:block;background:var(--ui-color-system-grouped-background);padding:8px 0 40px">
    ${foundations()}${atoms()}${molecules()}${organisms()}${templates()}${fidelityReport()}${provenance()}
  </ui-view>`;
}

function draw() {
  document.documentElement.style.colorScheme = state.dark ? 'dark' : 'light';
  document.body.style.background = state.dark ? '#000' : '#F2F2F7';
  render(app(), document.getElementById('main')!);
  // Push demo: rows with data-push push a detail view controller.
  document.querySelectorAll('[data-push]').forEach((cell) => {
    if ((cell as any)._wired) return;
    (cell as any)._wired = true;
    cell.addEventListener('didSelectItem', () => {
      const nav = cell.closest('ui-navigation-controller') as any;
      const vc = document.createElement('ui-view-controller') as any;
      vc.title = (cell as HTMLElement).dataset.push;
      vc.viewBackgroundColor = 'systemGroupedBackground';
      vc.innerHTML = `<ui-collection-view list-appearance="insetGrouped" scrolls="false"><ui-list-section header="Options">
        <ui-collection-view-list-cell text="${vc.title}"><ui-switch slot="accessory" on></ui-switch></ui-collection-view-list-cell>
        <ui-collection-view-list-cell configuration="valueCell" text="Detail" secondary-text="Value"></ui-collection-view-list-cell></ui-list-section></ui-collection-view>`;
      nav.pushViewController(vc, true);
      setTimeout(() => { (cell as any).isSelected = false; }, 400);
    });
  });
}

document.addEventListener('DOMContentLoaded', () => {
  draw();
  document.getElementById('appearance')!.addEventListener('valueChanged', (e: any) => { state.dark = e.detail.selectedSegmentIndex === 1; draw(); });
  document.getElementById('idiom')!.addEventListener('valueChanged', (e: any) => { state.idiom = e.detail.selectedSegmentIndex === 1 ? 'phone' : 'pad'; draw(); });
});
void nothing; void UIButtonConfiguration;
