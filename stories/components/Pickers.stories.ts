import type { Meta, StoryObj } from '@storybook/web-components-vite';
import { html } from 'lit';
import { UIPickerView, UIRefreshControl, UIPageViewController, UICalendarView, UICalendarSelectionSingleDate, UICalendarSelectionMultiDate, DateInterval } from 'uikit-lit';
import { screen } from '../support/device';

/** Pickers and pagers: UIPickerView, UIColorWell, UIRefreshControl, UIPageViewController, UICalendarView. */
const meta: Meta = { title: 'Components/Pickers' };
export default meta;

export const PickerView: StoryObj = {
  parameters: { docs: { description: { story: `Spinning wheels, one per component, driven by a data source and a delegate. Usage:

\`\`\`ts
const picker = new UIPickerView();
picker.dataSource = { numberOfComponents: () => 2, numberOfRowsInComponent: (c) => (c === 0 ? hours.length : minutes.length) };
picker.delegate = { titleForRow: (row, c) => (c === 0 ? hours[row] : minutes[row]), didSelectRow: (row, c) => {} };
picker.selectRow(3, 0, true);
\`\`\`` } } },
  render: () => {
    const hours = Array.from({ length: 12 }, (_, i) => String(i + 1)), minutes = Array.from({ length: 60 }, (_, i) => String(i).padStart(2, '0')), ampm = ['AM', 'PM'];
    const cols = [hours, minutes, ampm];
    const picker = new UIPickerView();
    picker.dataSource = { numberOfComponents: () => cols.length, numberOfRowsInComponent: (c) => cols[c].length };
    picker.delegate = { titleForRow: (r, c) => cols[c][r] };
    picker.selectRow(8, 0); picker.selectRow(30, 1); picker.selectRow(1, 2);
    return screen('Picker View', html`<div style="padding:16px">${picker}</div>`);
  },
};

export const ColorWell: StoryObj<{ selectedColor: string; supportsAlpha: boolean }> = {
  args: { selectedColor: '#ff6b35', supportsAlpha: true },
  parameters: { docs: { description: { story: `A control showing a colour that opens the colour picker; \`valueChanged\` fires on a pick. Usage:

\`\`\`ts
const well = new UIColorWell();
well.title = 'Accent';
well.selectedColor = UIColor.systemOrange;
well.addTarget(this, { action: this.colorChanged, for: 'valueChanged' });
\`\`\`` } } },
  render: (a) => screen('Color Well', html`<div style="padding:24px"><ui-color-well title="Accent" selected-color=${a.selectedColor} ?supports-alpha=${a.supportsAlpha}></ui-color-well></div>`),
};

export const RefreshControl: StoryObj = {
  parameters: { docs: { description: { story: `Pull a scroll view down from the top and release past 60 pt: the control spins and fires \`valueChanged\` until \`endRefreshing()\`. Usage:

\`\`\`ts
const refresh = new UIRefreshControl();
refresh.attributedTitle = 'Pull to refresh';
scrollView.prepend(refresh);                      // refreshControl
refresh.addEventListener('valueChanged', async () => { await reload(); refresh.endRefreshing(); });
refresh.beginRefreshing();                        // programmatic, no valueChanged
\`\`\`` } } },
  render: () => {
    const refresh = new UIRefreshControl();
    refresh.attributedTitle = 'Pull to refresh';
    refresh.addEventListener('valueChanged', () => setTimeout(() => refresh.endRefreshing(), 1500));
    const list = document.createElement('div');
    list.style.cssText = 'height:420px;overflow-y:auto;background:var(--ui-color-system-background)';
    list.append(refresh);
    for (let i = 1; i <= 20; i++) { const r = document.createElement('div'); r.textContent = `Row ${i}`; r.style.cssText = 'padding:12px 16px;border-bottom:1px solid var(--ui-color-separator)'; list.append(r); }
    return screen('Refresh Control', html`${list}`);
  },
};

export const PageViewController: StoryObj = {
  parameters: { docs: { description: { story: `Pages between view controllers by swipe, with a data source for the neighbours and a delegate for transitions. Usage:

\`\`\`ts
const pager = new UIPageViewController();
pager.dataSource = { viewControllerBefore: (vc) => pages[pages.indexOf(vc) - 1] ?? null,
                     viewControllerAfter: (vc) => pages[pages.indexOf(vc) + 1] ?? null,
                     presentationCount: () => pages.length, presentationIndex: () => index };
pager.delegate = { didFinishAnimating: (finished, previous, completed) => {} };
pager.setViewControllers([pages[0]], 'forward', false);
\`\`\`` } } },
  render: () => {
    const colours = ['systemBlue', 'systemGreen', 'systemOrange', 'systemPink'];
    const pages = colours.map((c, i) => { const p = document.createElement('div'); p.style.cssText = `background:var(--ui-color-${c.replace(/[A-Z]/g, (m) => '-' + m.toLowerCase())});color:#fff;display:flex;align-items:center;justify-content:center;font:600 28px system-ui`; p.textContent = `Page ${i + 1}`; return p; });
    const pager = new UIPageViewController();
    pager.style.cssText = 'height:380px';
    let index = 0;
    pager.dataSource = { viewControllerBefore: (v) => pages[pages.indexOf(v) - 1] ?? null, viewControllerAfter: (v) => pages[pages.indexOf(v) + 1] ?? null, presentationCount: () => pages.length, presentationIndex: () => index };
    pager.delegate = { didFinishAnimating: (_f, _p, ok) => { if (ok) { index = pages.indexOf(pager.viewControllers[0]); pager.requestUpdate(); } } };
    pager.setViewControllers([pages[0]]);
    return screen('Page View Controller', html`${pager}`);
  },
};

export const CalendarView: StoryObj<{ multi: boolean }> = {
  args: { multi: false },
  parameters: { docs: { description: { story: `A month calendar reusing the date picker's measured inline geometry, with single or multi-date selection and decorations. Usage:

\`\`\`ts
const calendar = new UICalendarView();
calendar.selectionBehavior = new UICalendarSelectionSingleDate({ dateSelection: (date) => {} });
// or new UICalendarSelectionMultiDate({ multiDateSelection: (d) => {}, multiDateSelection2: (d) => {} })
calendar.availableDateRange = new DateInterval(start, end);
calendar.decorationFor = (date) => (date.day === 14 ? { kind: 'default', color: 'var(--ui-color-system-red)' } : null);
\`\`\`` } } },
  render: (a) => {
    const cal = new UICalendarView();
    cal.selectionBehavior = a.multi ? new UICalendarSelectionMultiDate() : new UICalendarSelectionSingleDate();
    cal.availableDateRange = new DateInterval(new Date(2020, 0, 1), new Date(2035, 11, 31));
    cal.decorationFor = (d) => (d.day === 14 ? { kind: 'default', color: 'var(--ui-color-system-red)' } : d.day === 21 ? { kind: 'default', size: 'large' } : null);
    return screen('Calendar View', html`<div style="padding:8px">${cal}</div>`);
  },
};
void UICalendarView; void UIPageViewController; void UIRefreshControl; void UIPickerView;
