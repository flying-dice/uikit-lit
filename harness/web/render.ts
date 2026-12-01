/**
 * Builds each fixture from harness/fixtures.json with uikit-lit, placed exactly where the
 * Swift probe places the UIKit original (leaf views at (40, 140) in the root view, lists at
 * (0, 120), navigation controllers at (0, 0), full-screen fixtures fill the window).
 */
/// <reference types="vite/client" />
import '../../src/index.js';
import { loadSystemFonts } from '../../src/foundation/system-fonts.js';

// Apple's SF Symbols and SF fonts, when extracted on this machine (apple-assets/, git-ignored; README → Apple assets).
// Matches nothing in a checkout without them, which runs on the open alternatives.
import.meta.glob('../../apple-assets/*.register.ts', { eager: true });
import { menu as makeMenu, action, presentMenu } from '../../src/foundation/menu.js';
import { UIFont } from '../../src/foundation/font.js';
import { Calendar } from '../../src/foundation/calendar.js';
import { UIListContentConfiguration } from '../../src/components/molecules/list-content-configuration.js';
import { UITableView, UITableViewCell } from '../../src/components/organisms/table-view.js';
import { UITableViewController, UICollectionViewController } from '../../src/components/templates/table-view-controller.js';
import { UICollectionView } from '../../src/components/organisms/collection-view.js';
import { UIColorPickerViewController, UIFontPickerViewController } from '../../src/components/organisms/system-picker-views.js';
import { UIBarButtonItemGroup } from '../../src/foundation/bar-button-item-group.js';
import { UIBlurEffect } from '../../src/foundation/blur-effect.js';
import type { UIBlurEffectStyle } from '../../src/tokens/materials.js';
import type { UIWindow } from '../../src/components/templates/window.js';

type Props = Record<string, any>;
interface Fixture { id: string; kind: string; width?: number | 'screen'; height?: number | 'screen'; props: Props; idioms?: string[] }

const DEVICES = { pad: 'iPad Pro 13-inch (M4)', phone: 'iPhone 16 Pro' } as const;

function el<K extends keyof HTMLElementTagNameMap>(tag: K, attrs: Record<string, unknown> = {}, children: (Node | string)[] = []): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v === undefined || v === null) continue;
    if (k.startsWith('.')) { (e as any)[k.slice(1)] = v; continue; }
    if (v === false) continue;
    else e.setAttribute(k, v === true ? '' : String(v));
  }
  for (const c of children) e.append(c);
  return e;
}

const barItem = (d: Props, slot?: string) => el('ui-bar-button-item', {
  slot, 'system-item': d.systemItem, image: d.image, title: d.title, 'item-style': d.style, width: d.width,
});

function leaf(node: HTMLElement, width: number | undefined, screenW: number, atBottom = false) {
  node.style.position = 'absolute';
  node.style.left = width && width >= screenW ? '0px' : '40px';
  if (atBottom) node.style.bottom = '0px'; else node.style.top = '140px';
  if (width) node.style.width = `${width}px`;
  return node;
}

async function settle(ms = 600) {
  await new Promise((r) => setTimeout(r, ms));
  await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
  // Any face the fixture's text started loading (layout has run by now) must arrive before the capture.
  await document.fonts.ready;
}

/**
 * Renders a fixture into a fresh window. `host` defaults to the page body (the harness clears it first); Storybook
 * passes its story element, and `chrome` keeps the status bar and home indicator there.
 */
export async function renderFixture(f: Fixture, idiom: 'pad' | 'phone', style: 'light' | 'dark',
  options: { host?: HTMLElement; chrome?: boolean } = {}): Promise<{ selector: string; fullScreen: boolean }> {
  const host = options.host ?? document.body;
  host.innerHTML = '';
  // UIKit snapshots (drawHierarchy on the app window) never contain the status bar or home indicator.
  const win = el('ui-window', { device: DEVICES[idiom], 'user-interface-style': style, id: 'win', 'draws-system-chrome': options.chrome ? 'true' : 'false' }) as UIWindow;
  host.append(win);
  await win.updateComplete;
  const screenW = win.screenSize.width;
  const screenH = win.screenSize.height;
  const W = f.width === 'screen' ? screenW : f.width;
  const H = f.height === 'screen' ? screenH : f.height;
  const p = f.props;
  let node: HTMLElement;
  let fullScreen = false;
  switch (f.kind) {
    case 'button':
      node = leaf(el('ui-button', {
        configuration: p.style, title: p.title, subtitle: p.subtitle, image: p.image, 'button-size': p.buttonSize,
        'corner-style': p.cornerStyle, disabled: p.enabled === false,
      }), W, screenW); break;
    case 'legacyButton':
      node = leaf(el('ui-button', { 'button-type': p.type, title: p.title }), W, screenW); break;
    case 'switch': node = leaf(el('ui-switch', { on: p.on }), undefined, screenW); break;
    case 'slider': node = leaf(el('ui-slider', { value: p.value }), W ?? 300, screenW); break;
    case 'stepper': node = leaf(el('ui-stepper', { value: p.value }), undefined, screenW); break;
    case 'segmented': node = leaf(el('ui-segmented-control', { items: (p.items as string[]).join(','), 'selected-segment-index': p.selected }), W, screenW); break;
    case 'progress': node = leaf(el('ui-progress-view', { progress: p.progress, 'progress-view-style': p.style }), W ?? 300, screenW); break;
    case 'activity': node = leaf(el('ui-activity-indicator-view', { 'indicator-style': p.style, animating: 'false', '.isAnimating': false, 'hides-when-stopped': 'false' }), undefined, screenW); break;
    case 'pageControl': node = leaf(el('ui-page-control', { 'number-of-pages': p.pages, 'current-page': p.current, 'background-style': p.backgroundStyle }), undefined, screenW); break;
    case 'textField': node = leaf(el('ui-text-field', { 'border-style': p.borderStyle, placeholder: p.placeholder, '.text': p.text ?? '' }), W ?? 260, screenW); break;
    case 'searchTextField': node = leaf(el('ui-search-text-field', { placeholder: p.placeholder }), W ?? 300, screenW); break;
    case 'searchBar': node = leaf(el('ui-search-bar', { placeholder: p.placeholder, 'shows-cancel-button': p.showsCancelButton }), W ?? 390, screenW); break;
    case 'labels': {
      const box = el('div', { style: 'display:flex;flex-direction:column;align-items:flex-start' });
      for (const s of p.styles as string[]) box.append(el('ui-label', { font: s, text: s }));
      node = leaf(box, W ?? 400, screenW); break;
    }
    case 'labelLines': {
      const box = el('div', { style: 'display:flex;flex-direction:column;align-items:stretch' });
      for (const l of p.labels as Props[]) {
        box.append(el('ui-label', { font: l.style ?? `system:${l.size ?? 17}`, text: l.text, 'number-of-lines': l.lines ?? 0, style: 'display:block' }));
      }
      node = leaf(box, W ?? 300, screenW); break;
    }
    case 'list': {
      const cv = el('ui-collection-view', { 'list-appearance': p.appearance, scrolls: 'false' });
      for (const s of p.sections as Props[]) {
        const sec = el('ui-list-section', { header: s.header, footer: s.footer, 'header-style': p.headerStyle === 'prominent' ? 'prominent' : undefined });
        for (const c of s.cells as Props[]) {
          const cell = el('ui-collection-view-list-cell', {
            configuration: c.config, text: c.text, 'secondary-text': c.secondaryText, image: c.image,
            accessories: (c.accessories ?? []).join(' '), selected: c.selected,
          });
          if (c.textStyle || c.secondaryTextStyle) {
            // Fonts as apps set them: textProperties.font / secondaryTextProperties.font = UIFont.preferredFont(style).
            const content = (UIListContentConfiguration as unknown as Record<string, () => UIListContentConfiguration>)[c.config ?? 'cell']();
            content.text = c.text; content.secondaryText = c.secondaryText ?? null;
            if (c.textStyle) content.textProperties.font = UIFont.preferredFont(c.textStyle);
            if (c.secondaryTextStyle) content.secondaryTextProperties.font = UIFont.preferredFont(c.secondaryTextStyle);
            cell.contentConfiguration = content;
          }
          sec.append(cell);
        }
        cv.append(sec);
      }
      Object.assign(cv.style, { position: 'absolute', left: '0px', top: '120px', width: `${W ?? 390}px`, height: `${H ?? 400}px`, overflow: 'hidden' });
      node = cv; break;
    }
    case 'table': {
      const sections = p.sections as Props[];
      const table = new UITableView({ style: p.style });
      table.register(UITableViewCell, 'cell');
      table.dataSource = {
        numberOfSections: () => sections.length,
        numberOfRowsInSection: (_t, s) => sections[s].cells.length,
        titleForHeaderInSection: (_t, s) => sections[s].header ?? null,
        titleForFooterInSection: (_t, s) => sections[s].footer ?? null,
        cellForRowAt: (t, ip) => {
          const d = sections[ip.section].cells[ip.row] as Props;
          const cell = t.dequeueReusableCell('cell', ip);
          cell.cellStyle = d.style ?? 'default';
          const c = cell.defaultContentConfiguration();
          c.text = d.text; c.secondaryText = d.secondaryText ?? null;
          cell.contentConfiguration = c;
          cell.accessoryType = d.accessory ?? 'none';
          return cell;
        },
      };
      table.scrolls = false;
      Object.assign(table.style, { position: 'absolute', left: '0px', top: '120px', width: `${W ?? 390}px`, height: `${H ?? 400}px`, overflow: 'hidden' });
      node = table; break;
    }
    case 'tableViewController': {
      const sections = p.sections as Props[];
      const nav = el('ui-navigation-controller', { 'prefers-large-titles': p.largeTitle });
      const vc = new UITableViewController({ style: p.style });
      vc.title = p.title;
      if (p.largeTitle) vc.setAttribute('large-title-display-mode', 'always');
      vc.tableView.register(UITableViewCell, 'cell');
      vc.tableView.dataSource = {
        numberOfSections: () => sections.length,
        numberOfRowsInSection: (_t, s) => sections[s].cells.length,
        titleForHeaderInSection: (_t, s) => sections[s].header ?? null,
        titleForFooterInSection: (_t, s) => sections[s].footer ?? null,
        cellForRowAt: (t, ip) => {
          const d = sections[ip.section].cells[ip.row] as Props;
          const cell = t.dequeueReusableCell('cell', ip);
          cell.cellStyle = d.style ?? 'default';
          const c = cell.defaultContentConfiguration();
          c.text = d.text; c.secondaryText = d.secondaryText ?? null;
          cell.contentConfiguration = c;
          cell.accessoryType = d.accessory ?? 'none';
          return cell;
        },
      };
      nav.append(vc);
      Object.assign(nav.style, { position: 'absolute', left: '0px', top: '0px', width: `${W}px`, height: `${H ?? 520}px` });
      node = nav; break;
    }
    case 'collectionViewController': {
      const { UICollectionViewCompositionalLayout, UICollectionLayoutListConfiguration } = await import('../../src/components/organisms/collection-view.js');
      const { UIListContentConfiguration: LC } = await import('../../src/components/molecules/list-content-configuration.js');
      const nav = el('ui-navigation-controller', { 'prefers-large-titles': p.largeTitle });
      const vc = new UICollectionViewController({ collectionViewLayout: UICollectionViewCompositionalLayout.list(new UICollectionLayoutListConfiguration(p.appearance)) });
      vc.title = p.title;
      if (p.largeTitle) vc.setAttribute('large-title-display-mode', 'always');
      const reg = new UICollectionView.CellRegistration<any, string>((cell, _ip, title) => {
        const c = LC.cell(); c.text = title; cell.contentConfiguration = c; cell.setAttribute('accessories', 'disclosureIndicator');
      });
      const { UICollectionViewDiffableDataSource, NSDiffableDataSourceSnapshot } = await import('../../src/components/organisms/diffable-data-source.js') as any;
      const ds = new UICollectionViewDiffableDataSource(vc.collectionView, (cv: any, ip: any, item: string) => cv.dequeueConfiguredReusableCell(reg, ip, item));
      const snap = new NSDiffableDataSourceSnapshot();
      snap.appendSections(['main']); snap.appendItems(p.items);
      ds.apply(snap);
      nav.append(vc);
      Object.assign(nav.style, { position: 'absolute', left: '0px', top: '0px', width: `${W}px`, height: `${H ?? 520}px` });
      node = nav; break;
    }
    case 'colorPickerController': {
      const c = new UIColorPickerViewController();
      c.title = 'Colours'; // the probe simulator's locale is en_GB
      c.selectedColor = style === 'dark' ? 'rgb(10, 132, 255)' : 'rgb(0, 122, 255)'; // UIColor.systemBlue resolved
      node = c.view;
      Object.assign(node.style, { position: 'absolute', left: '0px', top: '0px', width: `${W ?? 390}px`, height: `${H ?? 600}px`, paddingTop: '59px' });
      break;
    }
    case 'fontPickerController': {
      const c = new UIFontPickerViewController();
      node = c.view;
      Object.assign(node.style, { position: 'absolute', left: '0px', top: '0px', width: `${W ?? 390}px`, height: `${H ?? 600}px`, overflow: 'hidden', paddingTop: '59px', boxSizing: 'border-box' });
      break;
    }
    case 'contentUnavailable':
      node = leaf(el('ui-content-unavailable-view', { image: p.image, text: p.text, 'secondary-text': p.secondaryText, 'button-title': p.buttonTitle }), W ?? 390, screenW);
      node.style.height = `${H ?? 400}px`; break;
    case 'navigationBar': {
      const nav = el('ui-navigation-controller', { 'prefers-large-titles': p.largeTitle });
      if (p.backTitle) nav.append(el('ui-view-controller', { title: p.backTitle }));
      const vc = el('ui-view-controller', { title: p.title, 'large-title-display-mode': p.largeTitle ? 'always' : undefined }) as any;
      for (const d of p.rightItems ?? []) vc.append(barItem(d, 'trailing-items'));
      for (const d of p.leftItems ?? []) vc.append(barItem(d, 'leading-items'));
      nav.append(vc);
      Object.assign(nav.style, { position: 'absolute', left: '0px', top: '0px', width: `${W}px`, height: `${H ?? 160}px` });
      win.append(nav);
      await settle(50);
      const ni = vc.navigationItem;
      const groupOf = (g: Props) => {
        const items = (g.items as Props[]).map((d) => barItem(d) as any);
        const rep = g.representative ? barItem(g.representative) as any : null;
        if (g.kind === 'optional') return UIBarButtonItemGroup.optionalGroup(g.id ?? 'o', items, true, rep);
        if (g.kind === 'movable') return UIBarButtonItemGroup.movableGroup(g.id ?? 'm', rep, items);
        return new UIBarButtonItemGroup({ barButtonItems: items, representativeItem: rep, kind: 'fixed' });
      };
      if (p.itemStyle) ni.style = p.itemStyle;
      if (p.titleMenu) {
        ni.titleMenuProvider = (suggested: any[]) => makeMenu({ children: [...suggested, ...(p.titleMenu as Props[]).map((d) => action({ title: d.title, image: d.image }))] });
      }
      if (p.rename) ni.renameDelegate = {};
      if (p.centerGroups) ni.centerItemGroups = (p.centerGroups as Props[]).map(groupOf);
      if (p.trailingGroups) ni.trailingItemGroups = (p.trailingGroups as Props[]).map(groupOf);
      if (p.leadingGroups) ni.leadingItemGroups = (p.leadingGroups as Props[]).map(groupOf);
      if (p.beginRename) { await settle(50); ni.rename(); await settle(50); }
      if (p.openTitleMenu) {
        await settle(100);
        const bar = vc.shadowRoot?.querySelector('ui-navigation-bar') as HTMLElement;
        (bar.shadowRoot?.querySelector('.title') as HTMLElement).click();
        await settle(400);
        fullScreen = true;
      }
      node = nav; break;
    }
    case 'toolbar': {
      const tb = el('ui-toolbar', { 'bar-position': 'any' });
      for (const d of p.items ?? []) tb.append(barItem(d));
      node = leaf(tb, W, screenW); break;
    }
    case 'tabBar': {
      const tb = el('ui-tab-bar', { 'selected-index': p.selected ?? 0 });
      for (const d of p.items ?? []) tb.append(el('ui-tab-bar-item', { title: d.title, image: d.image, 'badge-value': d.badge }));
      tb.style.setProperty('--ui-safe-area-bottom', '0px');
      node = leaf(tb, W, screenW); break;
    }
    case 'tabBarController': {
      const tbc = el('ui-tab-bar-controller', { mode: p.mode, '.sidebarHidden': !p.sidebarVisible });
      (p.tabs as Props[]).forEach((t, i) => {
        const nav = el('ui-navigation-controller');
        nav.append(el('ui-view-controller', { title: t.title }));
        tbc.append(el('ui-tab', { identifier: `tab${i}`, title: t.title, image: t.image }, [nav]));
      });
      node = tbc; fullScreen = true; break;
    }
    case 'splitView': {
      const svc = el('ui-split-view-controller', { 'split-style': p.style, 'preferred-split-behavior': 'tile',
        'preferred-display-mode': p.style === 'tripleColumn' ? 'twoBesideSecondary' : 'oneBesideSecondary' });
      const col = (slot: string, title: string) => { const n = el('ui-navigation-controller', { slot }); n.append(el('ui-view-controller', { title })); return n; };
      svc.append(col('primary', 'Primary'));
      if (p.style === 'tripleColumn') svc.append(col('supplementary', 'Supplementary'));
      svc.append(col('secondary', 'Secondary'));
      node = svc; fullScreen = true; break;
    }
    case 'alert': case 'actionSheet': {
      const a = el('ui-alert-controller', { title: p.title, message: p.message, 'preferred-style': f.kind === 'alert' ? 'alert' : 'actionSheet' });
      for (const d of p.actions ?? []) a.append(el('ui-alert-action', { title: d.title, 'action-style': d.style }));
      if (f.kind === 'actionSheet') {
        // The probe anchors iPad action sheets to a 1 × 1 sourceRect at (midX, 200) of the root view.
        const anchor = el('div', {});
        anchor.style.cssText = `position:absolute;left:${screenW / 2}px;top:200px;width:1px;height:1px`;
        win.append(anchor);
        (a as any).source = anchor;
      }
      win.append(a);
      await settle(50);
      (a as any).present();
      // The probe snapshots the settled alert; wait out the kit's 0.25 s fade/scale rather than capture it part-way.
      await settle(50);
      await Promise.all(Array.from(a.shadowRoot?.querySelectorAll('*') ?? []).flatMap((c) => c.getAnimations()).map((x) => x.finished.catch(() => {})));
      node = a; fullScreen = true; break;
    }
    case 'sheet': {
      const s = el('ui-sheet', { detents: p.detent === 'large' || p.detent === 'none' ? 'large' : 'medium,large', 'prefers-grabber-visible': p.grabber,
        'modal-presentation-style': p.detent === 'none' ? 'formSheet' : undefined });
      // The probe presents over a root view controller whose view is a plain systemBackground UIView.
      const root = el('ui-view', { 'background-color': 'systemBackground' });
      Object.assign(root.style, { position: 'absolute', inset: '0' });
      win.append(root, s);
      await settle(50);
      (s as any).present();
      // The probe snapshots the settled sheet; the kit's spring takes about a second to settle, so wait it out
      // rather than capture the card a couple of points short of its detent.
      await settle(50);
      await Promise.all(Array.from(s.shadowRoot?.querySelectorAll('.card') ?? []).flatMap((c) => c.getAnimations()).map((a) => a.finished.catch(() => {})));
      node = s; fullScreen = true; break;
    }
    case 'activitySheet': case 'documentPicker': case 'printSheet': {
      // OS sheets over the probe's plain systemBackground root: the share sheet is a 464 pt detent; the others a page sheet.
      const root = el('ui-view', { 'background-color': 'systemBackground' });
      Object.assign(root.style, { position: 'absolute', inset: '0' });
      win.append(root);
      const { presentOSSheet } = await import('../../src/components/organisms/os-sheets.js');
      let content: HTMLElement;
      if (f.kind === 'activitySheet') {
        content = el('ui-activity-sheet-view', { heading: 'Example Domain', subheading: 'example.com' });
        (content as any).apps = [{ title: 'Reminders', icon: 'reminders' }, { title: 'More', icon: 'more' }];
        (content as any).rows = [{ title: 'Copy', image: 'doc.on.doc' }];
      } else if (f.kind === 'documentPicker') content = el('ui-document-picker-view');
      else content = el('ui-print-options-view');
      await settle(50);
      const { sheet } = presentOSSheet(content, { host: win, detent: f.kind === 'activitySheet' ? 464 : 'large', shadow: f.kind !== 'printSheet' });
      await settle(50);
      await Promise.all(Array.from(sheet.shadowRoot?.querySelectorAll('.card') ?? []).flatMap((c) => c.getAnimations()).map((a) => a.finished.catch(() => {})));
      node = sheet; fullScreen = true; break;
    }
    case 'menu': {
      const b = el('ui-button', { configuration: 'plain', title: 'Menu' });
      Object.assign(b.style, { position: 'absolute', left: '40px', top: '160px', width: '100px', height: '44px' });
      win.append(b);
      await settle(50);
      presentMenu(makeMenu({ children: (p.items as Props[]).map((d) => action({ title: d.title, image: d.image, attributes: d.destructive ? ['destructive'] : [] })) }), b);
      node = b; fullScreen = true; break;
    }
    case 'scrollIndicatorScreen': {
      // UIScrollView at offset y = 500 with flashScrollIndicators(): the indicator capsule over a teal-to-orange gradient.
      const sv = el('ui-scroll-view', { style: `position:absolute;inset:0;background:var(--ui-color-system-background)` }) as any;
      const content = el('div', { style: `width:${screenW}px;height:3000px;background:linear-gradient(to bottom,var(--ui-color-system-teal),var(--ui-color-system-orange))` });
      sv.append(content);
      sv.contentInset = { top: 62, left: 0, bottom: 34, right: 0 }; // the window's safe area, as UIKit adjusts it
      win.append(sv);
      await sv.updateComplete; await settle(50);
      sv.setContentOffset({ x: 0, y: 500 }, false);
      sv.flashScrollIndicators();
      await settle(100);
      node = sv; fullScreen = true; break;
    }
    case 'findNavigator': {
      // UIFindInteraction.presentFindNavigator over a text view holding a search term: the page dims, results sit in pills.
      const { UIFindInteraction, UIFindSession, UIPlainTextSearching } = await import('../../src/foundation/find-interaction.js');
      const box = el('div', { style: 'position:absolute;inset:0;background:var(--ui-color-system-background)' });
      const text = (p.text ?? 'The quick brown fox jumps over the lazy dog. The fox returns, and the dog sleeps. A fox is a fox.') as string;
      const tv = el('ui-text-view', { editable: 'false', font: 'body', style: 'position:absolute;left:0;top:0;width:100%;height:100%;background:transparent;z-index:1' }) as any;
      tv.text = text;
      const hl = el('ui-find-highlights') as any;
      const bar = el('ui-find-bar') as any;
      box.append(hl, tv, bar);
      win.append(box);
      const interaction = new UIFindInteraction({ makeSession: () => new UIFindSession(new UIPlainTextSearching(text)) });
      interaction.presentFindNavigator(!!p.replace);
      interaction.session!.performSearch((p.search ?? 'fox') as string);
      hl.textView = tv; hl.session = interaction.session;
      bar.interaction = interaction; bar.showsReplace = !!p.replace;
      await settle(100);
      bar.focusSearchField();
      node = box; fullScreen = true; break;
    }
    case 'inputAccessory': {
      const box = el('div', { style: 'position:absolute;inset:0;background:var(--ui-color-system-background)' });
      const tv = el('ui-text-view', { editable: 'false', font: 'body', style: 'position:absolute;left:0;top:0;width:100%;height:100%' }) as any;
      tv.text = 'Formatting bar over a text view.';
      const bar = el('ui-input-accessory-bar', {}, [
        barItem({ image: 'bold' }), barItem({ image: 'italic' }), barItem({ image: 'underline' }),
        barItem({ systemItem: 'flexibleSpace' }), barItem({ title: 'Done', style: 'done' }),
      ]);
      box.append(tv, bar);
      win.append(box);
      node = box; fullScreen = true; break;
    }
    case 'pickerView': {
      const pv = el('ui-picker-view') as any;
      const comps = p.components as string[][];
      pv.dataSource = { numberOfComponents: () => comps.length, numberOfRowsInComponent: (c: number) => comps[c].length };
      pv.delegate = { titleForRow: (r: number, c: number) => comps[c][r] };
      (p.selected as number[] | undefined ?? []).forEach((r, c) => pv.selectRow(r, c, false));
      node = leaf(pv, W ?? 320, screenW);
      node.style.height = `${H ?? 216}px`; break;
    }
    case 'colorWell': {
      const named: Record<string, string> = { red: 'systemRed', green: 'systemGreen', blue: 'systemBlue' };
      const cw = el('ui-color-well', { title: p.title }) as any;
      if (p.color) cw.selectedColor = `var(--ui-color-${named[p.color].replace(/^system/, 'system-').toLowerCase()})`;
      node = leaf(cw, undefined, screenW); break;
    }
    case 'refreshControl': {
      const sc = el('div', { style: 'overflow:hidden;background:var(--ui-color-system-background);display:flex;flex-direction:column' });
      const rc = el('ui-refresh-control') as any;
      sc.append(rc);
      node = leaf(sc, W ?? 320, screenW);
      node.style.height = `${H ?? 200}px`;
      win.append(node);
      await settle(50);
      // Pulled 40 pt, released short of the threshold: the spinner's spokes are part-revealed, nothing animating.
      rc.model.pull = p.pull ?? 40; rc.model.onChange?.(); break;
    }
    case 'pageViewController': {
      const pvc = el('ui-page-view-controller') as any;
      const n = p.pages as number;
      const pages = Array.from({ length: n }, (_, i) => el('ui-view', { 'background-color': 'systemBackground' }, [el('ui-label', { text: `Page ${i + 1}`, style: 'position:absolute;left:50%;top:50%;transform:translate(-50%,-50%)' })]));
      pvc.dataSource = {
        viewControllerBefore: (vc: HTMLElement) => pages[pages.indexOf(vc) - 1] ?? null,
        viewControllerAfter: (vc: HTMLElement) => pages[pages.indexOf(vc) + 1] ?? null,
        presentationCount: () => n, presentationIndex: () => p.current,
      };
      await pvc.setViewControllers([pages[p.current]]);
      node = leaf(pvc, W ?? 320, screenW);
      node.style.height = `${H ?? 200}px`; break;
    }
    case 'calendarView': {
      const cv = el('ui-calendar-view') as any;
      const { UICalendarSelectionSingleDate, UICalendarSelectionMultiDate } = await import('../../src/foundation/calendar-selection.js');
      // UIKit's en_US week starts on Sunday.
      Object.defineProperty(Calendar.current, 'firstWeekday', { get: () => 1, configurable: true });
      cv.visibleDateComponents = { year: 2024, month: 3 };
      if (p.selection === 'multi') {
        const sel = new UICalendarSelectionMultiDate(null);
        for (const d of p.selected as number[]) sel.tap({ year: 2024, month: 3, day: d });
        cv.selectionBehavior = sel;
      } else {
        const sel = new UICalendarSelectionSingleDate(null);
        sel.setSelected({ year: 2024, month: 3, day: p.selected });
        cv.selectionBehavior = sel;
      }
      const dec = (p.decorated ?? []) as number[];
      cv.decorationFor = (d: any) => (d.month === 3 && dec.includes(d.day) ? { kind: 'default', size: 'large' } : null);
      node = leaf(cv, W ?? 320, screenW);
      node.style.height = `${H ?? 448.67}px`; break;
    }
    case 'blurGrid': {
      // The probe's blurGrid: 20 UIBlurEffect styles (3 columns x 7 rows) over 12 pt colour stripes.
      const styles = ['extraLight', 'light', 'dark', 'regular', 'prominent',
        'systemUltraThinMaterial', 'systemThinMaterial', 'systemMaterial', 'systemThickMaterial', 'systemChromeMaterial',
        'systemUltraThinMaterialLight', 'systemThinMaterialLight', 'systemMaterialLight', 'systemThickMaterialLight', 'systemChromeMaterialLight',
        'systemUltraThinMaterialDark', 'systemThinMaterialDark', 'systemMaterialDark', 'systemThickMaterialDark', 'systemChromeMaterialDark'];
      const stripes = ['#f00', '#0f0', '#00f', '#ff0', '#0ff', '#f0f', '#000', '#fff', '#ff8000', '#808080'];
      const box = el('div');
      box.style.cssText = 'position:absolute;width:360px;height:420px;background:#fff;overflow:hidden';
      for (let i = 0; i < 30; i++) {
        const s = el('div'); s.style.cssText = `position:absolute;left:${i * 12}px;top:0;width:12px;height:420px;background:${stripes[i % stripes.length]}`; box.append(s);
      }
      styles.forEach((st, i) => {
        // The real consumer: <ui-visual-effect-view effect=...> (blur-shot.ts treats it as a backdrop host for the WebKit capture).
        const ev = el('ui-visual-effect-view') as unknown as HTMLElement & { effect: string };
        ev.effect = st;
        ev.style.cssText = `position:absolute;left:${(i % 3) * 120 + 4}px;top:${Math.floor(i / 3) * 60 + 4}px;width:112px;height:52px`;
        box.append(ev);
      });
      node = leaf(box, 360, screenW); break;
    }
    case 'editMenu': {
      const box = el('div');
      box.style.cssText = 'position:absolute;left:40px;top:140px;width:340px;height:240px;background:var(--ui-color-system-background)';
      win.append(box);
      const { UIEditMenuInteraction, UIEditMenuConfiguration } = await import('../../src/foundation/edit-menu-interaction.js');
      const titles = (p.titles ?? ['Cut', 'Copy', 'Paste', 'Select All']) as string[];
      const interaction = new UIEditMenuInteraction({ menuFor: () => makeMenu({ children: titles.map((title) => action({ title })) }) });
      interaction.didMove(box);
      await settle(50);
      const c = UIEditMenuConfiguration.configuration(null, { x: 170, y: 140 });
      c.preferredPresentation = 'bar';
      interaction.presentEditMenu(c);
      node = box; fullScreen = true; break;
    }
    default:
      throw new Error(`unsupported kind ${f.kind}`);
  }
  if (!node.isConnected) win.append(node);
  node.id = 'fixture';
  await settle();
  return { selector: '#fixture', fullScreen };
}

/** Text runs, symbols and boxes in the probe's coordinate space (fixture root or window). */
export function collectGeometry(full: boolean) {
  // UIGraphicsImageRenderer sizes the snapshot ceil(points * scale) pixels; Playwright's clip would round instead.
  const dpr = window.devicePixelRatio || 1;
  const pxCeil = (pt: number) => Math.ceil(pt * dpr - 1e-3) / dpr;
  const win = document.querySelector('ui-window')!;
  const fixture = document.getElementById('fixture')!;
  const rootEl = full ? win : fixture;
  const base = rootEl.getBoundingClientRect();
  const rel = (r: DOMRect) => [r.left - base.left, r.top - base.top, r.width, r.height].map((n) => Math.round(n * 1000) / 1000);
  const texts: unknown[] = [];
  const images: unknown[] = [];
  const walk = (n: Node) => {
    if (n.nodeType === Node.TEXT_NODE) {
      const t = n.textContent?.trim();
      const parent = n.parentElement ?? ((n.parentNode as ShadowRoot | null)?.host as HTMLElement | undefined);
      if (t && parent) {
        const range = document.createRange();
        range.selectNodeContents(n);
        const r = range.getBoundingClientRect();
        const cs = getComputedStyle(parent);
        if (r.width > 0 && cs.visibility !== 'hidden' && cs.display !== 'none') {
          texts.push({ text: t, rect: rel(r), fontSize: parseFloat(cs.fontSize), fontWeight: Number(cs.fontWeight), color: cs.color,
            letterSpacing: cs.letterSpacing, lineHeight: cs.lineHeight, fontFamily: cs.fontFamily });
        }
      }
      return;
    }
    if (n instanceof Element) {
      if (n.tagName === 'UI-IMAGE-VIEW') {
        const r = n.getBoundingClientRect();
        const img = (n as any).image;
        if (r.width > 0) images.push({ name: typeof img === 'string' ? img : img?.systemName ?? null, rect: rel(r) });
      }
      if (n.shadowRoot) n.shadowRoot.childNodes.forEach(walk);
      if (n.tagName === 'SLOT') (n as HTMLSlotElement).assignedNodes({ flatten: true }).forEach(walk);
      else if (!n.shadowRoot) n.childNodes.forEach(walk);
    }
  };
  walk(rootEl);
  const fr = fixture.getBoundingClientRect();
  const wr = win.getBoundingClientRect();
  return {
    root: rel(base), frame: [fr.left - wr.left, fr.top - wr.top, fr.width, fr.height], texts, images,
    clip: full ? { x: wr.left, y: wr.top, width: wr.width, height: wr.height } : { x: fr.left - 16, y: fr.top - 16, width: pxCeil(fr.width + 32), height: pxCeil(fr.height + 32) },
    viewport: { width: wr.width, height: wr.height },
  };
}

(window as any).collectGeometry = collectGeometry;
(window as any).renderFixture = renderFixture;
// The bundled iOS fonts load before the first capture, so no fixture is drawn in a fallback font.
await loadSystemFonts();
(window as any).fixturesReady = true;
