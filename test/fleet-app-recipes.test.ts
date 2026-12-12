/**
 * The fleet-base layer and the recipes it feeds, measured in Chromium and WebKit against the look the approved NeoCloud
 * cards share (islands on a #f2f2f7 canvas, tinted washes, state pills, sentence-case sections, trailing values, the
 * round switch in the accent): `npm run test:fleet-app`.
 */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { chromium, webkit, type Page } from 'playwright-core';
import { createServer } from 'vite';

const root = fileURLToPath(new URL('..', import.meta.url));
const style = (page: Page, id: string, props: string[], pseudo?: string) => page.getByTestId(id).evaluate(
  (el, [names, p]) => Object.fromEntries((names as string[]).map((n) => [n, getComputedStyle(el, p as string | undefined).getPropertyValue(n)])),
  [props, pseudo] as const);
const part = (page: Page, id: string, name: string, prop: string) => page.getByTestId(id).evaluate(
  (el, [n, p]) => getComputedStyle(el.shadowRoot!.querySelector(`[part=${n}]`)!).getPropertyValue(p), [name, prop] as const);
const box = (page: Page, id: string) => page.getByTestId(id).evaluate((el) => {
  const r = el.getBoundingClientRect(); return { x: r.x, y: r.y, width: r.width, height: r.height, right: r.right };
});
/** The colour a CSS colour value resolves to, as rgb(), in the page. */
const resolve = (page: Page, color: string) => page.evaluate((c) => {
  const probe = document.createElement('i'); probe.style.color = c; document.querySelector('ui-window')!.append(probe);
  const value = getComputedStyle(probe).color; probe.remove(); return value;
}, color);
const channels = (rgb: string) => (rgb.match(/[\d.]+/g) ?? []).slice(0, 3).map(Number);
const near = (a: string, b: string, tolerance = 3) => channels(a).every((v, i) => Math.abs(v - channels(b)[i]) <= tolerance);

for (const engine of [chromium, webkit]) {
  test(`${engine.name()} fleet app base and recipes`, async (t) => {
    const server = await createServer({ root, logLevel: 'error', server: { host: '127.0.0.1', port: 0, hmr: false } });
    t.after(() => server.close());
    await server.listen();
    const browser = await engine.launch();
    t.after(() => browser.close());
    const url = new URL('harness/web/fleet-app.html', server.resolvedUrls?.local[0]).href;
    const open = async (scheme: 'light' | 'dark') => {
      const page = await browser.newPage({ colorScheme: scheme, viewport: { width: 480, height: 900 } });
      await page.goto(url);
      await page.waitForFunction(() => customElements.get('ui-switch') && document.querySelector('ui-switch')?.shadowRoot?.querySelector('[part=track]'));
      return page;
    };

    for (const [scheme, canvas, island] of [['light', 'rgb(242, 242, 247)', 'rgb(255, 255, 255)'], ['dark', 'rgb(28, 28, 34)', 'rgb(40, 40, 46)']] as const) {
      await t.test(`${scheme}: the cards' canvas and islands, and the base layer`, async () => {
        const page = await open(scheme);
        const body = await page.evaluate(() => ({ bg: getComputedStyle(document.body).backgroundColor, margin: getComputedStyle(document.body).margin }));
        assert.equal(body.bg, canvas);
        assert.equal(body.margin, '0px');
        assert.equal((await style(page, 'section-list', ['background-color']))['background-color'], island);
        // A plain list pane takes the island colour; its search field the canvas.
        const plain = await style(page, 'plain-pane', ['background-color', '--ui-search-field-fill']);
        assert.equal(plain['background-color'], island);
        assert.equal(await resolve(page, plain['--ui-search-field-fill']), canvas);
        // Any plain pane is the island colour, and its cards, islands and search fields take the canvas.
        assert.equal((await style(page, 'plain-sidebar', ['background-color']))['background-color'], island);
        assert.equal((await style(page, 'plain-card', ['background-color']))['background-color'], canvas);
        assert.equal((await style(page, 'plain-island', ['background-color']))['background-color'], canvas);
        assert.equal(await resolve(page, (await style(page, 'plain-sidebar', ['--ui-search-field-fill']))['--ui-search-field-fill']), canvas);
        assert.equal(await page.getByTestId('hidden').isVisible(), false);
        await page.keyboard.press('Tab');
        assert.deepEqual(await style(page, 'back', ['outline-style', 'outline-width']), { 'outline-style': 'solid', 'outline-width': '2px' });
        await page.close();
      });
    }

    await t.test('segmented control follows the ARIA tabs keyboard pattern', async () => {
      const page = await open('light');
      await page.evaluate(async () => {
        const segmented = document.createElement('ui-segmented-control') as HTMLElement & Record<string, unknown>;
        segmented.items = 'Board,Issues,Pages';
        segmented.selectedSegmentIndex = 0;
        segmented.dataset.testid = 'tabs';
        document.querySelector('ui-window')!.append(segmented);
        await (segmented as unknown as { updateComplete: Promise<unknown> }).updateComplete;
      });
      const state = () => page.getByTestId('tabs').evaluate((el) => ({
        selected: (el as unknown as { selectedSegmentIndex: number }).selectedSegmentIndex,
        focused: (el.shadowRoot!.activeElement as HTMLElement | null)?.dataset.index ?? null,
        tabbable: [...el.shadowRoot!.querySelectorAll('[role=tab]')].map((b) => (b as HTMLElement).tabIndex),
      }));
      assert.deepEqual((await state()).tabbable, [0, -1, -1]);
      await page.getByTestId('tabs').getByRole('tab', { name: 'Board' }).focus();
      await page.keyboard.press('ArrowRight');
      assert.deepEqual(await state(), { selected: 1, focused: '1', tabbable: [-1, 0, -1] });
      await page.keyboard.press('End');
      assert.equal((await state()).selected, 2);
      await page.keyboard.press('ArrowRight');
      assert.deepEqual(await state(), { selected: 0, focused: '0', tabbable: [0, -1, -1] });
      await page.keyboard.press('ArrowLeft');
      assert.equal((await state()).selected, 2);
      await page.close();
    });

    await t.test('a pointer action that opens something under the pointer does not click it', async () => {
      const page = await open('light');
      await page.evaluate(async () => {
        const w = window as unknown as { overlayClicks: number };
        w.overlayClicks = 0;
        const button = document.createElement('ui-button') as HTMLElement & Record<string, unknown>;
        button.title = 'Open';
        button.dataset.testid = 'opener';
        button.style.cssText = 'position:fixed;inset:200px auto auto 20px';
        button.addEventListener('primaryActionTriggered', () => {
          const overlay = document.createElement('button');
          overlay.style.cssText = 'position:fixed;inset:0;opacity:.5';
          overlay.addEventListener('click', () => { w.overlayClicks++; });
          document.body.append(overlay);
        });
        document.querySelector('ui-window')!.append(button);
        await (button as unknown as { updateComplete: Promise<unknown> }).updateComplete;
      });
      await page.getByTestId('opener').click();
      await page.waitForTimeout(450);
      assert.equal(await page.evaluate(() => (window as unknown as { overlayClicks: number }).overlayClicks), 0);
      // Later clicks on the new content still work.
      await page.mouse.click(300, 300);
      assert.equal(await page.evaluate(() => (window as unknown as { overlayClicks: number }).overlayClicks), 1);
      await page.close();
    });

    await t.test('native controls stay in the Tab order (Safari skips buttons without a tabindex)', async () => {
      const page = await open('light');
      const result = await page.evaluate(async () => {
        const { keepControlsInTabOrder } = await import('/dist/foundation/sequential-focus.js');
        const host = document.createElement('section');
        host.innerHTML = '<button id="a">Row</button><a id="b" href="#x">Link</a><h2 id="c" tabindex="-1">Heading</h2><button id="d" tabindex="-1">Roving</button>';
        document.querySelector('ui-window')!.append(host);
        const stop = keepControlsInTabOrder(host);
        const later = document.createElement('div');
        later.innerHTML = '<button id="e">Added later</button>';
        host.append(later);
        await new Promise((r) => setTimeout(r, 0));
        host.querySelector('#d')!.removeAttribute('tabindex');
        await new Promise((r) => setTimeout(r, 0));
        stop();
        return Object.fromEntries(['a', 'b', 'c', 'd', 'e'].map((id) => [id, host.querySelector(`#${id}`)!.getAttribute('tabindex')]));
      });
      assert.deepEqual(result, { a: '0', b: '0', c: '-1', d: '0', e: '0' });
      await page.close();
    });

    await t.test('a prompt real click elsewhere goes through after an action that removes its control', async () => {
      const page = await open('light');
      await page.evaluate(async () => {
        const w = window as unknown as { otherClicks: number };
        w.otherClicks = 0;
        const button = document.createElement('ui-button') as HTMLElement & Record<string, unknown>;
        button.title = 'Show';
        button.dataset.testid = 'vanishing';
        button.style.cssText = 'position:fixed;inset:200px auto auto 20px';
        button.addEventListener('primaryActionTriggered', () => button.remove());
        const other = document.createElement('button');
        other.textContent = 'Other row';
        other.dataset.testid = 'other';
        other.style.cssText = 'position:fixed;inset:400px auto auto 20px';
        other.addEventListener('click', () => { w.otherClicks++; });
        document.querySelector('ui-window')!.append(button, other);
        await (button as unknown as { updateComplete: Promise<unknown> }).updateComplete;
      });
      await page.getByTestId('vanishing').click();
      await page.getByTestId('other').click();
      assert.equal(await page.evaluate(() => (window as unknown as { otherClicks: number }).otherClicks), 1);
      await page.close();
    });

    await t.test('markup strings set as properties convert like attributes (Svelte, Vue)', async () => {
      const page = await open('light');
      const result = await page.evaluate(async () => {
        const button = document.createElement('ui-button') as HTMLElement & Record<string, unknown>;
        const segmented = document.createElement('ui-segmented-control') as HTMLElement & Record<string, unknown>;
        button.configuration = 'filled';
        segmented.items = 'Logs,Details';
        document.querySelector('ui-window')!.append(button, segmented);
        await (button as unknown as { updateComplete: Promise<unknown> }).updateComplete;
        await (segmented as unknown as { updateComplete: Promise<unknown> }).updateComplete;
        const configuration = button.configuration as { style?: string } | string;
        return {
          configuration: typeof configuration === 'string' ? configuration : configuration?.style,
          items: Array.isArray(segmented.items) ? (segmented.items as { title: string }[]).map((i) => i.title) : segmented.items,
        };
      });
      assert.deepEqual(result, { configuration: 'filled', items: ['Logs', 'Details'] });
      await page.close();
    });

    await t.test('Kit controls use the cards\' iOS text sizes and sheets fit a phone', async () => {
      const page = await open('light');
      const sizes = await page.evaluate(() => {
        const w = getComputedStyle(document.querySelector('ui-window')!);
        return ['body', 'headline', 'subheadline', 'footnote', 'large-title'].map((s) => w.getPropertyValue(`--ui-font-size-${s}`).trim());
      });
      assert.deepEqual(sizes, ['17px', '17px', '15px', '13px', '34px']);
      await page.setViewportSize({ width: 360, height: 700 });
      const width = await page.evaluate(() => {
        const sheet = document.createElement('dialog');
        sheet.className = 'ui-sheet';
        document.querySelector('ui-window')!.append(sheet);
        sheet.show();
        const w = sheet.getBoundingClientRect().width;
        sheet.remove();
        return w;
      });
      assert.equal(Math.round(width), 360 - 32);
      await page.close();
    });

    await t.test('selection, tones and controls follow the window tint', async () => {
      const page = await open('light');
      // The selected row: a 12 % wash of the tint over the island, the label and secondary text unchanged.
      const row = await style(page, 'selected-row', ['background-color', 'color']);
      assert.equal(row['background-color'], await resolve(page, 'color-mix(in srgb, rgb(0 99 108) 12%, transparent)'));
      assert.equal(row.color, 'rgb(16, 17, 22)');
      assert.equal((await style(page, 'selected-secondary', ['color'])).color, 'rgb(81, 92, 112)');
      // A pill and a tinted tile: the tone on a pale wash of it.
      const pill = await style(page, 'pill', ['color', 'background-color', 'border-top-left-radius', 'font-weight']);
      assert.equal(pill.color, 'rgb(0, 107, 80)');
      assert.ok(near(pill['background-color'], await resolve(page, 'color-mix(in srgb, rgb(0 107 80) 13%, white)')));
      assert.equal(pill['font-weight'], '600');
      // The tint as a tone: the window's accent on a pale wash of it.
      const tint = await style(page, 'tint-pill', ['color', 'background-color']);
      assert.equal(tint.color, 'rgb(0, 99, 108)');
      assert.ok(near(tint['background-color'], await resolve(page, 'color-mix(in srgb, rgb(0 99 108) 13%, white)')));
      // A blue tone beside the accent (the Notebooks card's research tile).
      assert.equal((await style(page, 'blue-pill', ['color'])).color, 'rgb(21, 91, 163)');
      // The opt-in capsule segmented control: 32 tall, its well and thumb capsules.
      await page.waitForFunction(() => document.querySelector('[data-testid=capsule]')?.shadowRoot?.querySelector('[part=selection]'));
      assert.equal(Math.round((await box(page, 'capsule')).height), 32);
      for (const name of ['background', 'selection']) {
        assert.equal(await part(page, 'capsule', name, 'border-top-left-radius'), '999px');
        assert.equal(await part(page, 'capsule', name, 'overflow'), 'hidden');
      }
      // The tile is a wash over what it sits on (white on an island), so it shows on a selected row's wash too.
      const tile = await style(page, 'tile', ['color', 'background-color']);
      assert.equal(tile.color, 'rgb(165, 36, 54)');
      assert.equal(tile['background-color'], await resolve(page, 'color-mix(in srgb, rgb(165 36 54) 13%, transparent)'));
      assert.equal((await style(page, 'state', ['color'])).color, 'rgb(165, 36, 54)');
      // Actions: capsules, the main one filled with the tint, the others tinted, 34 drawn and 44 to touch.
      assert.equal((await style(page, 'action-main', ['background-color'])) ['background-color'], 'rgb(0, 99, 108)');
      const action = await style(page, 'action', ['color', 'border-top-left-radius']);
      assert.deepEqual(action, { color: 'rgb(0, 99, 108)', 'border-top-left-radius': '999px' });
      assert.equal(Math.round((await box(page, 'action')).height), 34);
      assert.equal((await style(page, 'action', ['height'], '::before')).height, '44px');
      assert.equal((await style(page, 'danger', ['color'])).color, 'rgb(165, 36, 54)');
      // The switch as the cards draw it (Todos, Pages, Services, Containers): a 63 x 28 capsule, its thumb a 37 x 24
      // capsule 2 in, the tint when on.
      const sw = await box(page, 'switch');
      assert.deepEqual([Math.round(sw.width), Math.round(sw.height)], [63, 28]);
      assert.equal(await part(page, 'switch', 'track', 'background-color'), 'rgb(0, 99, 108)');
      assert.ok(parseFloat(await part(page, 'switch', 'track', 'border-top-left-radius')) >= 14);
      const thumb = await page.getByTestId('switch').evaluate((el) => {
        const r = el.shadowRoot!.querySelector('[part=thumb]')!.getBoundingClientRect(); const h = el.getBoundingClientRect();
        return { width: r.width, height: r.height, right: h.right - r.right, top: r.top - h.top };
      });
      assert.deepEqual([thumb.width, thumb.height, thumb.right, thumb.top].map(Math.round), [37, 24, 2, 2]);
      assert.ok(parseFloat(await part(page, 'switch', 'thumb', 'border-top-left-radius')) >= 12);
      await page.close();
    });

    await t.test('the switch is a 44 pt target past its 28 pt drawing; without fleet-base it stays UIKit\'s 51 x 31', async () => {
      const page = await open('light');
      const sw = await box(page, 'switch');
      assert.equal((await style(page, 'switch', ['height'], '::before')).height, '44px');
      // A press 7 pt above or below the drawn track hits the switch and toggles it; one 9 pt away does not.
      const hit = (y: number) => page.evaluate(([x, py]) => (document.elementFromPoint(x, py) as HTMLElement | null)?.dataset.testid ?? null,
        [sw.x + sw.width / 2, y] as const);
      assert.equal(await hit(sw.y - 7), 'switch');
      assert.equal(await hit(sw.y + sw.height + 7), 'switch');
      assert.notEqual(await hit(sw.y - 9), 'switch');
      const on = () => page.getByTestId('switch').getAttribute('aria-checked');
      assert.equal(await on(), 'true');
      await page.mouse.click(sw.x + sw.width / 2, sw.y - 7);
      assert.equal(await on(), 'false');
      // fleet-base styles only the document's switches: one in a shadow root keeps the kit's UISwitch drawing (the
      // window's UISwitch metrics, 51 x 31 at UIKit's scale), a round thumb and no touch area past it.
      const plain = await page.evaluate(async () => {
        const host = document.createElement('div');
        document.querySelector('ui-window')!.append(host);
        const control = document.createElement('ui-switch') as HTMLElement & { updateComplete: Promise<unknown> };
        control.setAttribute('on', '');
        host.attachShadow({ mode: 'open' }).append(control);
        await control.updateComplete;
        const cs = getComputedStyle(control);
        const [w, h, inset] = ['width', 'height', 'thumb-inset'].map((n) => parseFloat(cs.getPropertyValue(`--ui-m-switch-${n}`)));
        const r = control.getBoundingClientRect();
        const t = control.shadowRoot!.querySelector('[part=thumb]')!.getBoundingClientRect();
        return {
          drawn: [r.width, r.height, t.width, t.height, parseFloat(getComputedStyle(control, '::before').height)].map(Math.round),
          metrics: [w, h, h - 2 * inset, h - 2 * inset, h].map(Math.round),
        };
      });
      assert.deepEqual(plain.drawn, plain.metrics);
      assert.notDeepEqual(plain.drawn.slice(0, 2), [63, 28]);
      await page.close();
    });

    await t.test('sections, values and titles', async () => {
      const page = await open('light');
      assert.deepEqual(await style(page, 'title', ['font-size', 'font-weight', 'line-height']), { 'font-size': '34px', 'font-weight': '700', 'line-height': '41px' });
      assert.ok((await box(page, 'back')).height >= 44);
      // A native toolbar icon: a plain 44 target without the platform's button chrome; the glass one keeps its surface.
      assert.deepEqual(await style(page, 'plain-icon', ['border-top-width', 'background-color', 'width', 'height']),
        { 'border-top-width': '0px', 'background-color': 'rgba(0, 0, 0, 0)', width: '44px', height: '44px' });
      const glass = await style(page, 'glass-icon', ['border-top-width', 'background-color']);
      assert.deepEqual(glass, { 'border-top-width': '1px', 'background-color': 'rgb(255, 255, 255)' });
      const header = await style(page, 'section-header', ['font-size', 'font-weight', 'text-transform', 'padding-left']);
      assert.deepEqual(header, { 'font-size': '15px', 'font-weight': '600', 'text-transform': 'none', 'padding-left': '0px' });
      const [h, list] = [await box(page, 'section-header'), await box(page, 'section-list')];
      assert.equal(Math.round(list.y - (h.y + h.height)), 8);
      assert.equal(Math.round(h.x), Math.round(list.x));
      assert.deepEqual(await style(page, 'setting', ['padding-left', 'padding-top', 'font-size']), { 'padding-left': '16px', 'padding-top': '10px', 'font-size': '15px' });
      assert.ok((await box(page, 'setting')).height >= 44);
      assert.equal((await style(page, 'section-list', ['border-top-left-radius']))['border-top-left-radius'], '12px');
      assert.deepEqual(await style(page, 'setting-2', ['left', 'height', 'content'], '::before'), { left: '16px', height: '1px', content: '""' });
      assert.equal((await style(page, 'setting', ['content'], '::before')).content, 'none');
      // A value sits at the island's trailing edge, inset 16, and keeps its line breaks.
      const [value, island] = [await box(page, 'value'), await box(page, 'definition')];
      assert.equal(Math.round(island.right - value.right), 16);
      assert.deepEqual(await style(page, 'value', ['white-space', 'text-align']), { 'white-space': 'pre-line', 'text-align': 'end' });
      assert.equal((await style(page, 'key', ['color'])).color, 'rgb(81, 92, 112)');
      // A section keeps a long one-line row to its column; the row truncates.
      assert.equal(Math.round((await box(page, 'narrow-section')).width), 120);
      await page.close();
    });

    await t.test('rows on a plain pane', async () => {
      const page = await open('light');
      // Inset 10 with a rounded wash for the open row; the separator starts at the text, as on the cards.
      assert.deepEqual(await style(page, 'plain-open', ['padding-left', 'border-top-left-radius', 'font-size']),
        { 'padding-left': '10px', 'border-top-left-radius': '10px', 'font-size': '15px' });
      assert.equal((await style(page, 'plain-open', ['background-color']))['background-color'],
        await resolve(page, 'color-mix(in srgb, rgb(0 99 108) 12%, transparent)'));
      assert.equal((await style(page, 'plain-row', ['background-color']))['background-color'], 'rgba(0, 0, 0, 0)');
      await page.close();
    });

    await t.test('a non-scrolling text view is as tall as its one line', async () => {
      const page = await open('light');
      await page.waitForFunction(() => document.querySelector('ui-text-view')?.shadowRoot?.querySelector('textarea')?.style.height);
      // One line of 17 pt text (22 pt and its leading) in the text container's 8 pt insets, not the textarea's default two rows.
      const height = (await box(page, 'grown-text')).height;
      assert.ok(height >= 38 && height < 44, `height ${height}`);
      await page.close();
    });

    await t.test('a plain list pane, media separators and the toast', async () => {
      const page = await open('light');
      // A plain list pane is the island colour, and its search fields take the canvas.
      const plain = await style(page, 'plain-list', ['background-color', '--ui-search-field-fill']);
      assert.equal(plain['background-color'], 'rgb(255, 255, 255)');
      assert.equal(await resolve(page, plain['--ui-search-field-fill']), 'rgb(242, 242, 247)');
      // Media-row separators start at the text column whatever the tile size: 16 + 34 + 12.
      assert.equal((await style(page, 'media-row-2', ['left'], '::before')).left, '62px');
      // The toast: the sheet surface with its hairline, 14 round, 44 tall, the action in the tint.
      const toast = await style(page, 'toast', ['background-color', 'border-top-left-radius', 'border-top-width', 'position']);
      assert.deepEqual(toast, { 'background-color': 'rgb(255, 255, 255)', 'border-top-left-radius': '14px', 'border-top-width': '1px', position: 'fixed' });
      assert.ok((await box(page, 'toast')).height >= 44);
      assert.ok((await box(page, 'toast-action')).height >= 44);
      assert.equal((await style(page, 'toast-action', ['color'])).color, 'rgb(0, 99, 108)');
      await page.close();
    });

    await t.test('a plain reading pane, tags, the capsule segmented control and reading text', async () => {
      const page = await open('light');
      // A plain reading pane is white, its islands on the canvas.
      assert.equal((await style(page, 'plain-detail', ['background-color']))['background-color'], 'rgb(255, 255, 255)');
      assert.equal((await style(page, 'plain-detail-island', ['background-color']))['background-color'], 'rgb(242, 242, 247)');
      // A tag: a pill in the tint that is a button without a border, cut to its row with an ellipsis.
      const tag = await style(page, 'tag-pill', ['color', 'border-top-width']);
      assert.deepEqual(tag, { color: 'rgb(0, 99, 108)', 'border-top-width': '0px' });
      assert.ok((await box(page, 'tag-pill')).width <= 200);
      assert.ok(await page.getByTestId('tag-pill').evaluate((el) => {
        const text = el.firstElementChild!; return getComputedStyle(text).textOverflow === 'ellipsis' && text.scrollWidth > text.clientWidth;
      }));
      // The cards' segmented control is a capsule.
      assert.equal(await part(page, 'segmented', 'background', 'border-top-left-radius'), '999px');
      assert.equal(await part(page, 'segmented', 'selection', 'border-top-left-radius'), '999px');
      // Reading text: Title 2, Body, Headline and Subheadline list items; code scrolls sideways on an island.
      const font = (id: string) => style(page, id, ['font-size', 'font-weight', 'line-height']);
      assert.deepEqual(await font('prose-h1'), { 'font-size': '22px', 'font-weight': '700', 'line-height': '28px' });
      assert.deepEqual(await font('prose-p'), { 'font-size': '17px', 'font-weight': '400', 'line-height': '22px' });
      assert.deepEqual(await font('prose-h2'), { 'font-size': '17px', 'font-weight': '600', 'line-height': '22px' });
      assert.deepEqual(await font('prose-li'), { 'font-size': '15px', 'font-weight': '400', 'line-height': '20px' });
      const [paragraph, heading] = [await box(page, 'prose-p'), await box(page, 'prose-h2')];
      assert.equal(Math.round(heading.y - (paragraph.y + paragraph.height)), 16);
      assert.ok(await page.getByTestId('prose-pre').evaluate((el) => el.scrollWidth > el.clientWidth && el.clientWidth <= 240));
      assert.equal((await style(page, 'prose-pre', ['background-color']))['background-color'], 'rgb(242, 242, 247)');
      // Task items: no bullet or indent, a 44 pt row, the box in line with the reading text; marked text on pale yellow.
      assert.equal((await style(page, 'prose-task', ['list-style-type']))['list-style-type'], 'none');
      assert.equal(Math.round((await box(page, 'prose-task')).height), 44);
      const [check, prose] = [await box(page, 'prose-check'), await box(page, 'prose')];
      assert.equal(Math.round(check.x + 14 - prose.x), 0);
      assert.equal((await style(page, 'prose-mark', ['background-color']))['background-color'], await resolve(page, 'rgb(255 204 0 / 30%)'));
      assert.equal((await style(page, 'prose-mark', ['color'])).color, (await style(page, 'prose-marked', ['color'])).color);
      await page.close();
    });
    for (const [scheme, canvas, island] of [['light', 'rgb(242, 242, 247)', 'rgb(255, 255, 255)'], ['dark', 'rgb(28, 28, 34)', 'rgb(40, 40, 46)']] as const) {
      await t.test(`${scheme}: a plain detail pane with its islands on the canvas, and a callout in its tone`, async () => {
        const page = await open(scheme);
        assert.equal((await style(page, 'plain-detail', ['background-color']))['background-color'], island);
        assert.equal((await style(page, 'plain-detail-island', ['background-color']))['background-color'], canvas);
        // The callout: an 8 % wash of its tone over what it sits on, the heading in the tone, details in secondary text.
        const green = scheme === 'light' ? 'rgb(0 107 80)' : 'rgb(134 223 188)';
        const callout = await style(page, 'callout', ['background-color', 'border-top-left-radius', 'font-size']);
        assert.equal(callout['background-color'], await resolve(page, `color-mix(in srgb, ${green} 8%, transparent)`));
        assert.deepEqual([callout['border-top-left-radius'], callout['font-size']], ['12px', '13px']);
        const title = await style(page, 'callout-title', ['color', 'font-weight', 'font-size']);
        assert.deepEqual(title, { color: await resolve(page, green), 'font-weight': '600', 'font-size': '15px' });
        await page.close();
      });
    }
    await t.test('a centred bar title, a glass status capsule and a plain detail pane', async () => {
      const page = await open('light');
      // The inline title sits on the bar's centre beside a leading button, in headline type.
      const [bar, title] = [await box(page, 'centered-bar'), await box(page, 'centered-title')];
      assert.ok(Math.abs((bar.x + bar.width / 2) - (title.x + title.width / 2)) <= 1);
      assert.deepEqual(await style(page, 'centered-title', ['font-size', 'font-weight', 'line-height']),
        { 'font-size': '17px', 'font-weight': '600', 'line-height': '22px' });
      // A long title truncates between the leading button and the actions, which keep their 44 pt.
      const [leading, long, action] = [await box(page, 'centered-long-leading'), await box(page, 'centered-long-title'), await box(page, 'centered-action')];
      assert.equal(Math.round(leading.width), 44);
      assert.equal(Math.round(action.width), 44);
      assert.ok(long.x >= leading.right && long.right <= action.x, JSON.stringify({ leading, long, action }));
      assert.equal((await style(page, 'centered-long-title', ['text-overflow']))['text-overflow'], 'ellipsis');
      // The status capsule: the round glass, 44 tall, as wide as its footnote words in secondary text.
      const statusCapsule = await style(page, 'status-capsule', ['border-top-left-radius', 'font-size', 'color', 'background-color']);
      assert.deepEqual(statusCapsule, { 'border-top-left-radius': '999px', 'font-size': '13px', color: 'rgb(81, 92, 112)', 'background-color': 'rgb(255, 255, 255)' });
      const [pill, round] = [await box(page, 'status-capsule'), await box(page, 'round')];
      assert.equal(Math.round(pill.height), 44);
      assert.ok(pill.width > 44);
      assert.deepEqual([Math.round(round.width), Math.round(round.height)], [44, 44]);
      // A plain detail pane is the island colour.
      assert.equal((await style(page, 'plain-detail', ['background-color']))['background-color'], 'rgb(255, 255, 255)');
      await page.close();
    });

    await t.test('a Kit button draws one focus ring, around its shape', async () => {
      const page = await open('light');
      await page.getByTestId('shaped-button').evaluate(async (el) => {
        await (el as unknown as { updateComplete: Promise<unknown> }).updateComplete; (el as HTMLElement).focus();
      });
      // The page's 2 px ring stays off the host; the button's own ring follows its corners (the Calculator card's keys).
      assert.equal((await style(page, 'shaped-button', ['outline-style']))['outline-style'], 'none');
      assert.equal(await part(page, 'shaped-button', 'content', 'outline-style'), 'solid');
      assert.equal(await part(page, 'shaped-button', 'content', 'border-top-left-radius'), '999px');
      await page.close();
    });

    await t.test('per-card hooks keep the defaults and take a card value', async () => {
      const page = await open('light');
      // Defaults: a 52 pt bar, 10 pt grouped islands, 10 x 16 media rows, a two-line subtitle, 44 pt sidebar rows.
      assert.equal((await style(page, 'title-bar', ['min-height']))['min-height'], '52px');
      assert.deepEqual(await style(page, 'selected-row', ['padding-top', 'padding-left', 'min-height']),
        { 'padding-top': '10px', 'padding-left': '16px', 'min-height': '62px' });
      assert.equal((await style(page, 'selected-secondary', ['-webkit-line-clamp']))['-webkit-line-clamp'], '2');
      assert.equal((await style(page, 'media-row-2', ['right'], '::before')).right, '0px');
      assert.deepEqual(await style(page, 'section-header', ['font-size', 'line-height']), { 'font-size': '15px', 'line-height': '20px' });
      assert.equal((await style(page, 'check', ['border-top-left-radius'], '::after'))['border-top-left-radius'], '50%');
      // A sidebar's group label in footnote capitals.
      assert.deepEqual(await style(page, 'caps-header', ['font-size', 'text-transform', 'color']),
        { 'font-size': '13px', 'text-transform': 'uppercase', color: 'rgb(81, 92, 112)' });
      // A card's values, each a one-line variable on an ancestor (the Notes card's here).
      assert.equal((await style(page, 'hooked-bar', ['min-height']))['min-height'], '60px');
      assert.equal((await style(page, 'hooked-header', ['padding-left']))['padding-left'], '20px');
      assert.equal((await style(page, 'hooked-list', ['border-top-left-radius']))['border-top-left-radius'], '24px');
      assert.deepEqual(await style(page, 'hooked-open', ['padding-top', 'padding-left', 'min-height']),
        { 'padding-top': '18px', 'padding-left': '20px', 'min-height': '70px' });
      assert.equal((await style(page, 'hooked-open', ['background-color']))['background-color'], await resolve(page, 'rgb(238 161 11 / 18%)'));
      assert.equal((await style(page, 'hooked-subtitle', ['-webkit-line-clamp']))['-webkit-line-clamp'], '1');
      assert.deepEqual(await style(page, 'hooked-row-2', ['left', 'right'], '::before'), { left: '102px', right: '20px' });
      assert.deepEqual(await style(page, 'hooked-sidebar-row', ['min-height', 'padding-left', 'font-size']),
        { 'min-height': '52px', 'padding-left': '20px', 'font-size': '17px' });
      assert.equal((await style(page, 'hooked-sidebar-2', ['left'], '::before')).left, '102px');
      // The Notebooks card's Headline section titles and rounded-square task boxes.
      assert.deepEqual(await style(page, 'hooked-header', ['font-size', 'line-height']), { 'font-size': '17px', 'line-height': '22px' });
      assert.equal((await style(page, 'hooked-check', ['border-top-left-radius'], '::after'))['border-top-left-radius'], '4px');
      // Its 25 pt reading leading and leading-aligned pane titles (the default bar centres its title between the items).
      assert.equal((await style(page, 'hooked-prose-p', ['line-height']))['line-height'], '25px');
      assert.deepEqual(await style(page, 'hooked-plain-row', ['font-size', 'line-height']), { 'font-size': '17px', 'line-height': '22px' });
      await page.waitForFunction(() => document.querySelector('[data-testid=hooked-nav-bar]')?.shadowRoot?.querySelector('[part=title]'));
      assert.equal(await part(page, 'nav-bar', 'title', 'justify-content'), 'center');
      // A bar item is a 44 pt touch target.
      assert.ok((await box(page, 'bar-item')).height >= 44 && (await box(page, 'bar-item')).width >= 44);
      assert.equal(await part(page, 'hooked-nav-bar', 'title', 'justify-content'), 'start');
      // A callout's details: secondary 13 pt by default, the Telemetry card's 15 pt in the tone through its hooks.
      assert.deepEqual(await style(page, 'callout', ['color', 'font-size', 'line-height']),
        { color: 'rgb(81, 92, 112)', 'font-size': '13px', 'line-height': '18px' });
      assert.deepEqual(await style(page, 'hooked-callout', ['color', 'font-size', 'line-height']),
        { color: await resolve(page, 'rgb(165 36 54)'), 'font-size': '15px', 'line-height': '20px' });
      // A menu picker in a value row: the choice at the trailing edge in the tint, a bare 44 pt target, the row 44 tall.
      const picker = await style(page, 'picker', ['appearance', 'background-color', 'border-top-width', 'color', 'text-align']);
      assert.deepEqual(picker, { appearance: 'none', 'background-color': 'rgba(0, 0, 0, 0)', 'border-top-width': '0px',
        color: 'rgb(0, 99, 108)', 'text-align': 'end' });
      const [pickerRow, select] = [await box(page, 'picker-row'), await box(page, 'picker')];
      assert.ok(select.height >= 44 && select.width >= 44, JSON.stringify(select));
      assert.ok(Math.abs(select.right - (pickerRow.right - 16)) <= 1, JSON.stringify({ pickerRow, select }));
      assert.equal(Math.round(pickerRow.height), 44);
      await page.getByTestId('picker').selectOption('Warn');
      assert.equal(await page.getByTestId('picker').inputValue(), 'Warn');
      // The editor: no border, fill or ring of its own, in the type of the page around it.
      await page.getByTestId('editor').focus();
      assert.deepEqual(await style(page, 'editor', ['border-top-width', 'background-color', 'outline-style', 'font-size', 'font-weight', 'resize']),
        { 'border-top-width': '0px', 'background-color': 'rgba(0, 0, 0, 0)', 'outline-style': 'none', 'font-size': '28px', 'font-weight': '700', resize: 'none' });
      await page.close();
    });

    for (const [scheme, canvas, island, blue, teal, orange] of [
      ['light', 'rgb(242, 242, 247)', 'rgb(255, 255, 255)', 'rgb(21 91 163)', 'rgb(0 120 138)', 'rgb(156 78 5)'],
      ['dark', 'rgb(28, 28, 34)', 'rgb(40, 40, 46)', 'rgb(130 186 255)', 'rgb(114 214 224)', 'rgb(255 189 122)']] as const) {
      await t.test(`${scheme}: a conversation (the Agents card): bubble, author, cards, steps, status and composer`, async () => {
        const page = await open(scheme);
        // Blue and teal tones, and the section header's size as a per-card hook.
        assert.equal((await style(page, 'blue-tile', ['color'])).color, await resolve(page, blue));
        assert.equal((await style(page, 'teal-tile', ['color'])).color, await resolve(page, teal));
        assert.equal((await style(page, 'section-header', ['font-size']))['font-size'], '15px');
        assert.equal((await style(page, 'hooked-section-font', ['font-size']))['font-size'], '17px');
        // The person's message: trailing, as wide as its words, Body on the tint's 12 % wash.
        const bubble = await style(page, 'bubble', ['background-color', 'font-size', 'border-top-left-radius', 'padding-top', 'padding-left']);
        assert.deepEqual(bubble, { 'background-color': await resolve(page, 'color-mix(in srgb, rgb(0 99 108) 12%, transparent)'),
          'font-size': '17px', 'border-top-left-radius': '18px', 'padding-top': '8px', 'padding-left': '14px' });
        const [chat, said] = [await box(page, 'chat'), await box(page, 'bubble')];
        assert.ok(Math.abs(said.right - (chat.right - 16)) <= 1 && said.width <= (chat.width - 32) * 0.8 + 1, JSON.stringify({ chat, said }));
        // The author: a 28 pt tile and Headline.
        assert.deepEqual(await style(page, 'author', ['font-size', 'font-weight']), { 'font-size': '17px', 'font-weight': '600' });
        assert.equal(Math.round((await box(page, 'author-tile')).width), 28);
        // Cards: the plan on the canvas fill, the request on a wash of its tone with a hairline, titles in Headline.
        assert.equal((await style(page, 'plan', ['background-color']))['background-color'], canvas);
        const request = await style(page, 'request', ['background-color', 'border-top-color', 'border-top-left-radius']);
        assert.equal(request['background-color'], await resolve(page, `color-mix(in srgb, ${orange} 8%, ${island})`));
        assert.equal(request['border-top-color'], await resolve(page, `color-mix(in srgb, ${orange} 20%, transparent)`));
        assert.equal(request['border-top-left-radius'], '16px');
        assert.deepEqual(await style(page, 'request-title', ['font-size', 'font-weight']), { 'font-size': '17px', 'font-weight': '600' });
        // The command stays whole and scrolls inside its card; the plain action has no capsule.
        assert.equal((await style(page, 'command', ['white-space', 'overflow-x']))['overflow-x'], 'auto');
        assert.ok(await page.getByTestId('command').evaluate((el) => el.scrollWidth > el.clientWidth));
        assert.equal((await style(page, 'plain-action', ['background-color']))['background-color'], 'rgba(0, 0, 0, 0)');
        // A toned card's actions keep the tint.
        assert.equal((await style(page, 'request-main', ['background-color']))['background-color'], 'rgb(0, 99, 108)');
        // Steps: green when done, the tint in progress, tertiary to do; 26 apart.
        assert.equal(Math.round((await box(page, 'step-active')).height), 26);
        const glyph = async (id: string) => page.getByTestId(id).locator('ui-image-view').evaluate((el) => getComputedStyle(el).color);
        const words = async (id: string) => page.getByTestId(id).locator('> span').evaluate((el) => getComputedStyle(el).color);
        assert.equal(await glyph('step-done'), await resolve(page, 'var(--fleet-green)'));
        assert.equal(await glyph('step-active'), await resolve(page, 'rgb(0 99 108)'));
        assert.equal(await glyph('step-todo'), await resolve(page, 'var(--fleet-label-tertiary)'));
        assert.equal(await words('step-todo'), await resolve(page, 'var(--fleet-label)'));
        // Working… with a 16 pt spinner in the tint; a centred note.
        assert.equal(Math.round((await box(page, 'spinner')).width), 16);
        assert.equal(await page.getByTestId('spinner').evaluate((el) => getComputedStyle(el.shadowRoot!.querySelector('svg')!).color), await resolve(page, 'rgb(0 99 108)'));
        assert.equal((await style(page, 'note', ['text-align']))['text-align'], 'center');
        // The composer: the band between pane and canvas, a 44 pt capsule field on the canvas, the round button in the tint.
        const band = await style(page, 'composer', ['background-color', 'padding-left']);
        assert.ok(near(band['background-color'], await resolve(page, `color-mix(in srgb, ${canvas} 50%, ${island})`)));
        assert.equal(band['padding-left'], '16px');
        const field = await style(page, 'composer-field', ['background-color', 'border-top-left-radius', 'font-size']);
        assert.deepEqual(field, { 'background-color': canvas, 'border-top-left-radius': '22px', 'font-size': '17px' });
        assert.equal(Math.round((await box(page, 'composer-field')).height), 44);
        const send = await box(page, 'composer-send');
        assert.deepEqual([Math.round(send.width), Math.round(send.height)], [44, 44]);
        assert.equal((await style(page, 'composer-send', ['background-color']))['background-color'], 'rgb(0, 99, 108)');
        await page.close();
      });
    }

    for (const [scheme, surface] of [['light', 'rgb(18, 25, 43)'], ['dark', 'rgb(18, 25, 43)']] as const) {
      await t.test(`${scheme}: program output on its dark island, tones drawn in the dark appearance`, async () => {
        const page = await open(scheme);
        const output = await style(page, 'console', ['background-color', 'color', 'font-size', 'white-space', 'border-top-left-radius']);
        assert.deepEqual(output, { 'background-color': surface, color: 'rgb(245, 245, 251)', 'font-size': '13px',
          'white-space': 'pre-wrap', 'border-top-left-radius': '12px' });
        assert.equal((await style(page, 'console-level', ['color'])).color, 'rgb(134, 223, 188)');
        assert.equal((await style(page, 'console-time', ['color'])).color, 'rgb(186, 190, 205)');
        // No rim by default; a card's surface and hairline are hooks (the Terminal card's here).
        assert.equal((await style(page, 'console', ['border-top-width']))['border-top-width'], '0px');
        assert.deepEqual(await style(page, 'hooked-console', ['background-color', 'border-top-width', 'border-top-color', 'font-size', 'line-height']),
          { 'background-color': 'rgb(12, 17, 25)', 'border-top-width': '1px', 'border-top-color': 'rgb(31, 38, 50)', 'font-size': '17px', 'line-height': '24px' });
        await page.close();
      });

      await t.test(`${scheme}: a row of touch keys, 44 pt each, drawn apart, the held one in the tint`, async () => {
        const page = await open(scheme);
        const fill = scheme === 'light' ? 'rgb(118 118 128 / 0.16)' : 'rgb(118 118 128 / 0.32)';
        const key = await style(page, 'touch-key', ['background-color', 'background-clip', 'border-top-width', 'font-size', 'font-weight', 'font-family']);
        assert.equal(key['background-color'], await resolve(page, fill));
        assert.deepEqual([key['background-clip'], key['border-top-width'], key['font-size'], key['font-weight']], ['padding-box', '2px', '13px', '600']);
        assert.match(key['font-family'], /JetBrains Mono/);
        const [row, first] = [await box(page, 'key-row'), await box(page, 'touch-key')];
        assert.ok(first.width >= 44 && first.height >= 44, JSON.stringify(first));
        assert.ok(Math.abs(first.width * 7 - row.width) <= 1, JSON.stringify({ row, first }));
        assert.equal((await style(page, 'key-held', ['background-color']))['background-color'], 'rgb(0, 99, 108)');
        assert.equal((await style(page, 'hooked-key', ['background-color']))['background-color'], 'rgb(38, 43, 54)');
        await page.close();
      });
    }

    await t.test('touch keys show below 700, and from 700 only where the device reports touch', async () => {
      for (const [width, hasTouch, shows] of [[699, false, true], [700, false, false], [1032, false, false], [700, true, true],
        [1032, true, true], [393, true, true]] as const) {
        const context = await browser.newContext({ viewport: { width, height: 800 }, hasTouch });
        const page = await context.newPage();
        await page.goto(url);
        assert.equal(await page.getByTestId('key-row').isVisible(), shows, JSON.stringify({ width, hasTouch }));
        // A key row the app hides (no session to type into) stays hidden on a touch screen too.
        await page.getByTestId('key-row').evaluate((row) => { row.hidden = true; });
        assert.equal(await page.getByTestId('key-row').isVisible(), false, JSON.stringify({ width, hasTouch, hidden: true }));
        await context.close();
      }
    });

    await t.test('a sheet\'s navigation bar spans its top edge; its offset and gap are hooks', async () => {
      const page = await open('light');
      const measure = (hooks: string) => page.evaluate((style) => {
        const sheet = document.createElement('dialog');
        sheet.className = 'ui-sheet';
        sheet.setAttribute('style', style);
        sheet.innerHTML = '<header class="ui-title-bar ui-title-bar--centered ui-sheet-header"><h2 class="ui-title-bar-title">Session</h2>'
          + '<div class="ui-title-bar-actions"><button class="ui-toolbar-back" type="button">Done</button></div></header><p>Shell</p>';
        document.querySelector('ui-window')!.append(sheet);
        sheet.showModal();
        const [s, h, p] = [sheet, sheet.firstElementChild!, sheet.lastElementChild!].map((e) => e.getBoundingClientRect());
        const result = { padding: getComputedStyle(sheet).paddingTop, left: h.left - s.left, right: s.right - h.right, top: h.top - s.top,
          gap: p.top - h.bottom, height: h.height, content: p.left - s.left, position: getComputedStyle(sheet.firstElementChild!).position };
        sheet.close(); sheet.remove();
        return result;
      }, hooks);
      // The sheet keeps its 16 pt padding; the bar runs edge to edge inside its 1 px rim, flush with the top, its items 16 in.
      assert.deepEqual(await measure(''), { padding: '16px', left: 1, right: 1, top: 1, gap: 0, height: 52, content: 17, position: 'sticky' });
      // The Terminal Session sheet's bar sits 8 pt down with 4 pt under it.
      assert.deepEqual(await measure('--ui-sheet-header-offset: 8px; --ui-sheet-header-gap: 4px'),
        { padding: '16px', left: 1, right: 1, top: 9, gap: 4, height: 52, content: 17, position: 'sticky' });
      await page.close();
    });

    await t.test('the window follows the visual viewport, so an on-screen keyboard shortens it instead of covering it', async () => {
      const page = await open('light');
      await page.setViewportSize({ width: 480, height: 800 });
      const height = () => page.evaluate(() => {
        let workspace = document.querySelector<HTMLElement>('[data-testid=window-workspace]');
        if (!workspace) {
          workspace = document.createElement('main');
          workspace.className = 'ui-workspace';
          workspace.dataset.testid = 'window-workspace';
          document.querySelector('ui-window')!.append(workspace);
        }
        return workspace.getBoundingClientRect().height;
      });
      // By default the window is the dynamic viewport's height, as before.
      assert.equal(await height(), 800);
      await page.evaluate(async () => {
        const { followVisualViewport } = await import('/dist/foundation/visual-viewport.js');
        (window as unknown as { stopFollowing: () => void }).stopFollowing = followVisualViewport();
      });
      assert.equal(await page.evaluate(() => document.documentElement.style.getPropertyValue('--ui-window-height')), '');
      await page.setViewportSize({ width: 480, height: 600 });
      await page.waitForFunction(() => document.documentElement.style.getPropertyValue('--ui-window-height') === `${visualViewport!.height}px`);
      assert.equal(await height(), 600);
      // A keyboard's shorter visible height, as the helper publishes it, sizes the window.
      await page.evaluate(() => document.documentElement.style.setProperty('--ui-window-height', '420px'));
      assert.equal(await height(), 420);
      await page.evaluate(() => (window as unknown as { stopFollowing: () => void }).stopFollowing());
      assert.equal(await page.evaluate(() => document.documentElement.style.getPropertyValue('--ui-window-height')), '');
      assert.equal(await height(), 600);
      await page.close();
    });
  });
}
