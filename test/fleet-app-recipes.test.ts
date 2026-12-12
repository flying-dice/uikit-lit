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
import { PNG } from 'pngjs';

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

    await t.test('spaced rows, row glyph colour, a first-line glyph and the console inset take card values', async () => {
      const page = await open('light');
      const gap = async (a: string, b: string) => { const [x, y] = [await box(page, a), await box(page, b)]; return Math.round(y.y - (x.y + x.height)); };
      assert.equal(await gap('spaced-1', 'spaced-2'), 2);
      assert.equal(await gap('gap-1', 'gap-2'), 12);
      assert.equal((await style(page, 'media-tint', ['color'])).color, await resolve(page, 'var(--ui-tint)'));
      // The hook's colour holds on the open row too (the DNS card's selected Names glyph).
      assert.equal((await style(page, 'media-label', ['color'])).color, await resolve(page, 'var(--fleet-label)'));
      const [media, title] = [await box(page, 'first-line-media'), await box(page, 'first-line-title')];
      assert.ok(Math.abs((media.y + media.height / 2) - (title.y + title.height / 2)) <= 1.5, JSON.stringify({ media, title }));
      assert.deepEqual(await style(page, 'console', ['padding-top', 'padding-left']), { 'padding-top': '12px', 'padding-left': '16px' });
      assert.deepEqual(await style(page, 'console-hooked', ['padding-top', 'padding-left']), { 'padding-top': '8px', 'padding-left': '12px' });
      await page.close();
    });

    await t.test('a short bar keeps its 44 pt items, and the opt-in header rule, foot fill and centred inspector tile', async () => {
      const page = await open('light');
      await page.setViewportSize({ width: 1032, height: 900 });
      const [bar, item] = [await box(page, 'short-bar'), await box(page, 'short-bar-item')];
      assert.equal(Math.round(bar.height), 52);
      assert.ok(item.y >= bar.y && item.y + item.height <= bar.y + bar.height + 0.5, JSON.stringify({ bar, item }));
      assert.equal((await style(page, 'filled-foot', ['background-color']))['background-color'], await resolve(page, 'var(--fleet-background-grouped)'));
      const [tile, name] = [await box(page, 'centred-tile'), await box(page, 'centred-inspector')];
      assert.ok(Math.abs((tile.y + tile.height / 2) - (name.y + name.height / 2)) <= 1, JSON.stringify({ tile, name }));
      await page.setViewportSize({ width: 393, height: 852 });
      assert.equal((await style(page, 'always-header', ['border-bottom-width']))['border-bottom-width'], '1px');
      await page.close();
    });

    await t.test('a trailing control keeps its column inside plain and inset-grouped lists', async () => {
      const page = await open('light');
      for (const id of ['plain-trailing-row', 'inset-trailing-row']) {
        assert.equal((await style(page, id, ['padding-right']))['padding-right'], '83px', id);
      }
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
      // The toast sits 24 over the window's foot; the top toast 12 under its top, centred, with the same look.
      const foot = await box(page, 'toast');
      assert.equal(Math.round(foot.y + foot.height), 900 - 24);
      const top = await box(page, 'toast-top');
      assert.equal(Math.round(top.y), 12);
      assert.ok(Math.abs(top.x + top.width / 2 - 240) <= 1, `centre ${top.x + top.width / 2}`);
      assert.ok(top.height >= 44);
      assert.deepEqual(await style(page, 'toast-top', ['background-color', 'border-top-left-radius', 'position']),
        { 'background-color': 'rgb(255, 255, 255)', 'border-top-left-radius': '14px', position: 'fixed' });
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
    await t.test('a task list: the leading completion control, edge hairlines and the list Label (the Todos card)', async () => {
      const page = await open('light');
      await page.waitForFunction(() => [...document.querySelectorAll('[data-testid=task-list] ui-image-view, [data-testid=compact-footnote] ui-image-view')]
        .every((v) => v.shadowRoot?.querySelector('svg')));
      const [list, item, check, row] = [await box(page, 'task-list'), await box(page, 'task-1'), await box(page, 'task-check'), await box(page, 'task-row')];
      // The control: a 44 pt target 16 in, centred on the row's height, above the row it does not open.
      assert.deepEqual([check.width, check.height], [44, 44]);
      assert.equal(check.x - list.x, 16);
      assert.ok(Math.abs(check.y + 22 - (row.y + row.height / 2)) <= 0.5, JSON.stringify({ check, row }));
      assert.equal(await page.evaluate(([x, y]) => (document.elementFromPoint(x, y) as HTMLElement).closest('button')?.dataset.testid,
        [check.x + 22, check.y + 22]), 'task-check');
      // The row spans the item (its wash runs under the control), its text 68 in, 12 x 16 padding.
      assert.deepEqual([row.x, row.width], [item.x, item.width]);
      assert.deepEqual(await style(page, 'task-row', ['padding-left', 'padding-top', 'padding-right', 'padding-bottom']),
        { 'padding-left': '68px', 'padding-top': '12px', 'padding-right': '16px', 'padding-bottom': '12px' });
      // Hairlines over the first row and under the last at the separators' inset; none at a list's edges without the option.
      assert.deepEqual(await style(page, 'task-1', ['top', 'left', 'right', 'height'], '::before'), { top: '0px', left: '108px', right: '16px', height: '1px' });
      assert.deepEqual(await style(page, 'task-2', ['bottom', 'left', 'right', 'height'], '::after'), { bottom: '0px', left: '108px', right: '16px', height: '1px' });
      assert.equal((await style(page, 'task-2', ['top'], '::before')).top, '0px');
      assert.equal((await page.locator('[data-testid=plain-list] li').first().evaluate((el) => getComputedStyle(el, '::before').content)), 'none');
      assert.equal((await page.locator('[data-testid=plain-list] li').last().evaluate((el) => getComputedStyle(el, '::after').content)), 'none');
      // The list Label: the glyph centred in a 24 pt column, its words 16 after it (40 past the column), on the hooks;
      // compact by default (the Services and Containers cards), the words 5 after the glyph.
      const [glyph, words] = [await box(page, 'label-glyph'), await box(page, 'label-text')];
      assert.equal(glyph.width, 24);
      assert.equal(glyph.x, row.x + 68);
      assert.equal(words.x - glyph.x, 40);
      const [compact, compactWords] = [await box(page, 'compact-glyph'), await box(page, 'compact-text')];
      assert.ok(compact.width > 8 && compact.width < 20, JSON.stringify(compact));
      assert.equal(compactWords.x - compact.right, 5);
      await page.close();
    });

    await t.test('a rounded-rect field: drawn at the card height inside a 44 pt target', async () => {
      const page = await open('light');
      await page.waitForFunction(() => document.querySelector('[data-testid=composer-field-35]')?.shadowRoot?.querySelector('[part=border]'));
      const drawn = (id: string) => page.getByTestId(id).evaluate((el) => {
        const b = el.shadowRoot!.querySelector('[part=border]')!.getBoundingClientRect(); const h = el.getBoundingClientRect();
        const input = el.shadowRoot!.querySelector('input')!.getBoundingClientRect();
        return { target: h.height, border: b.height, top: b.y - h.y, input: input.height };
      });
      // 28 drawn by default, the Todos card's 35 through --ui-text-field-height; both centred in a 44 pt field that is all input.
      assert.deepEqual(await drawn('rounded-field'), { target: 44, border: 28, top: 8, input: 44 });
      assert.deepEqual(await drawn('composer-field-35'), { target: 44, border: 35, top: 4.5, input: 44 });
      // A tap at the target's edge, outside the drawn field, starts editing.
      const field = await box(page, 'composer-field-35');
      await page.mouse.click(field.x + field.width / 2, field.y + 2);
      assert.equal(await page.getByTestId('composer-field-35').evaluate((el) => el.shadowRoot!.activeElement?.tagName), 'INPUT');
      await page.close();
    });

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
      // Bar buttons in one capsule: no padding of their own, so the capsule is as wide as its two 44 pt buttons.
      await page.waitForFunction(() => [...document.querySelectorAll('[data-testid=button-capsule] ui-button')]
        .every((b) => b.getBoundingClientRect().width >= 44));
      const capsule = await style(page, 'button-capsule', ['padding-left', 'padding-right']);
      assert.deepEqual(capsule, { 'padding-left': '0px', 'padding-right': '0px' });
      assert.equal((await style(page, 'status-capsule', ['padding-left']))['padding-left'], '10px');
      // The phone bar's title is centred when it fits between Back and the capsule, at the leading side when it does
      // not, and centred again once the bar is wide enough (it does not keep the leading placement).
      const titleCentre = async () => { const [b, t] = [await box(page, 'default-nav-bar'), await box(page, 'phone-bar-title')];
        return { bar: b.x + b.width / 2, title: t.x + t.width / 2 }; };
      const resizeBar = (width: number) => page.getByTestId('phone-bar-frame').evaluate(async (el, w) => {
        (el as HTMLElement).style.width = `${w}px`;
        await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
        await (el.firstElementChild as unknown as { updateComplete: Promise<unknown> }).updateComplete;
      }, width);
      await resizeBar(360);
      let centres = await titleCentre();
      assert.ok(Math.abs(centres.bar - centres.title) <= 1, `centred at 360: ${JSON.stringify(centres)}`);
      await resizeBar(250);
      centres = await titleCentre();
      assert.ok(centres.title < centres.bar - 5, `leading at 250: ${JSON.stringify(centres)}`);
      await resizeBar(393);
      centres = await titleCentre();
      assert.ok(Math.abs(centres.bar - centres.title) <= 1, `centred again at 393: ${JSON.stringify(centres)}`);
      // A plain detail pane is the island colour.
      assert.equal((await style(page, 'plain-detail', ['background-color']))['background-color'], 'rgb(255, 255, 255)');
      await page.close();
    });

    await t.test('the Skills card: footnote subtitles, a lowered bar, 44 pt tags and capsule, a pane hairline, a full-screen sheet', async () => {
      const page = await open('light');
      // Defaults stay: Subheadline subtitles, the bar's contents centred, 10 pt sidebar gaps, 16 pt over a subheading.
      assert.deepEqual(await style(page, 'selected-secondary', ['font-size', 'line-height']), { 'font-size': '15px', 'line-height': '20px' });
      assert.equal((await style(page, 'title-bar', ['padding-top']))['padding-top'], '0px');
      assert.equal((await style(page, 'default-sidebar-row', ['column-gap']))['column-gap'], '10px');
      // The card's values through the hooks: Footnote 13/18 descriptions, titles 6 low on the bar, narrower sidebar gaps,
      // subheadings on the paragraphs' 10.
      assert.deepEqual(await style(page, 'hooked-subtitle', ['font-size', 'line-height']), { 'font-size': '13px', 'line-height': '18px' });
      assert.equal((await style(page, 'hooked-bar', ['padding-top']))['padding-top'], '6px');
      assert.equal((await style(page, 'hooked-sidebar-row', ['column-gap']))['column-gap'], '4px');
      const [para, heading] = [await box(page, 'hooked-prose-p'), await box(page, 'hooked-prose-h2')];
      assert.equal(Math.round(heading.y - (para.y + para.height)), 10);
      // A tag button keeps its 24 pt capsule and is a 44 pt target, a short one 44 wide too.
      const hit = (x: number, y: number) => page.evaluate(([px, py]) => {
        const el = document.elementFromPoint(px, py); return (el?.closest('[data-testid]') as HTMLElement | null)?.dataset.testid ?? null;
      }, [x, y]);
      await page.getByTestId('tag-pill').scrollIntoViewIfNeeded();
      const tag = await box(page, 'tag-pill');
      assert.equal(Math.round(tag.height), 24);
      assert.equal(await hit(tag.x + 20, tag.y - 9), 'tag-pill');
      assert.equal(await hit(tag.x + 20, tag.y + tag.height + 9), 'tag-pill');
      const short = await box(page, 'short-pill');
      assert.ok(short.width < 44, JSON.stringify(short));
      const middle = short.x + short.width / 2;
      assert.equal(await hit(middle - 21, short.y + 12), 'short-pill');
      assert.equal(await hit(middle + 21, short.y + 12), 'short-pill');
      // The capsule segmented control: drawn 32, touched 44; a press above a segment chooses it.
      await page.waitForFunction(() => document.querySelector('[data-testid=capsule]')?.shadowRoot?.querySelectorAll('.seg').length === 3);
      await page.getByTestId('capsule').scrollIntoViewIfNeeded();
      const capsule = await box(page, 'capsule');
      assert.equal(Math.round(capsule.height), 32);
      const issues = capsule.x + capsule.width / 2;
      assert.equal(await hit(issues, capsule.y - 5), 'capsule');
      assert.equal(await hit(issues, capsule.y + capsule.height + 5), 'capsule');
      await page.mouse.click(issues, capsule.y - 5);
      assert.equal(await page.getByTestId('capsule').evaluate((el) => (el as unknown as { selectedSegmentIndex: number }).selectedSegmentIndex), 1);
      // The default control is a 44 pt target past its drawing too.
      await page.getByTestId('segmented').scrollIntoViewIfNeeded();
      const plain = await box(page, 'segmented');
      assert.equal(await hit(plain.x + plain.width / 4, plain.y - (44 - plain.height) / 2 + 1), 'segmented');
      // A Markdown source in the monospaced type.
      assert.deepEqual(await style(page, 'mono-editor', ['font-size', 'line-height', 'border-top-width']), { 'font-size': '15px', 'line-height': '20px', 'border-top-width': '0px' });
      assert.match((await style(page, 'mono-editor', ['font-family']))['font-family'], /JetBrains Mono/);
      // A pane's head: no hairline in the compact stack, the workspace separator beside other panes.
      assert.equal((await style(page, 'pane-header', ['border-bottom-width']))['border-bottom-width'], '0px');
      await page.setViewportSize({ width: 1032, height: 900 });
      assert.deepEqual(await style(page, 'pane-header', ['border-bottom-width', 'border-bottom-color']),
        { 'border-bottom-width': '1px', 'border-bottom-color': 'rgb(228, 228, 235)' });
      // A full-screen sheet covers the window without rim or corners; its bar sits on the sheet's 20 pt inset.
      await page.getByTestId('full-sheet').evaluate((el) => (el as HTMLDialogElement).showModal());
      const sheet = await box(page, 'full-sheet');
      assert.deepEqual([sheet.x, sheet.y, sheet.width, sheet.height], [0, 0, 1032, 900]);
      assert.deepEqual(await style(page, 'full-sheet', ['border-top-width', 'border-top-left-radius', 'padding-left', 'box-shadow']),
        { 'border-top-width': '0px', 'border-top-left-radius': '0px', 'padding-left': '20px', 'box-shadow': 'none' });
      assert.equal((await style(page, 'full-sheet-bar', ['padding-left']))['padding-left'], '0px');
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
      // A navigation bar is 50 pt, and takes the same bar-height hook (the iPad Notebooks card's 60 pt bars).
      await page.waitForFunction(() => document.querySelector('[data-testid=nav-bar]')?.shadowRoot?.querySelector('[part=bar]'));
      assert.equal(await part(page, 'default-nav-bar', 'bar', 'height'), '50px');
      assert.equal(await part(page, 'nav-bar', 'bar', 'height'), '60px');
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
      // A plain row's inset: 8 x 12 by default; the Telemetry card's timeline steps reach the content edge, their text near the top.
      assert.deepEqual(await style(page, 'default-row', ['padding-top', 'padding-right', 'padding-bottom', 'padding-left']),
        { 'padding-top': '8px', 'padding-right': '12px', 'padding-bottom': '8px', 'padding-left': '12px' });
      assert.deepEqual(await style(page, 'hooked-row', ['padding-top', 'padding-right', 'padding-bottom', 'padding-left']),
        { 'padding-top': '4px', 'padding-right': '0px', 'padding-bottom': '13px', 'padding-left': '0px' });
      // A section's rows straight under its heading, and a card row's corners (the Telemetry card's Try It); 8 and 10 by default.
      const [gapHeader, gapList] = [await box(page, 'hooked-gap-header'), await box(page, 'hooked-gap-list')];
      assert.equal(Math.round(gapList.y - (gapHeader.y + gapHeader.height)), 0);
      assert.equal((await style(page, 'default-card-row', ['border-top-left-radius']))['border-top-left-radius'], '10px');
      assert.equal((await style(page, 'hooked-card-row', ['border-top-left-radius']))['border-top-left-radius'], '20px');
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

    await t.test('sidebar counts, footnote spacing, section spacing and pane feet (the Notes card)', async () => {
      const page = await open('light');
      const secondary = await resolve(page, 'var(--fleet-label-secondary)');
      const tertiary = await resolve(page, 'var(--fleet-label-tertiary)');
      // Counts: the row's size in the secondary colour by default, selected or not.
      assert.deepEqual(await style(page, 'count', ['font-size', 'color', 'font-variant-numeric']),
        { 'font-size': '17px', color: secondary, 'font-variant-numeric': 'tabular-nums' });
      assert.deepEqual(await style(page, 'count-open', ['font-size', 'color']), { 'font-size': '17px', color: secondary });
      // The Notes card's caption-size light grey, on the open row too.
      assert.deepEqual(await style(page, 'hooked-count', ['font-size', 'color']), { 'font-size': '12px', color: tertiary });
      assert.deepEqual(await style(page, 'hooked-count-open', ['font-size', 'color']), { 'font-size': '12px', color: tertiary });
      // Footnotes: 5 between every item by default; the card's 10 between items and 18 from a glyph to its words.
      await page.waitForFunction(() => document.querySelectorAll('[data-testid$=footnote-glyph]').length === 2);
      const spacing = async (prefix: string) => {
        const [time, glyph, name] = [await box(page, `${prefix}footnote-time`), await box(page, `${prefix}footnote-glyph`), await box(page, `${prefix}footnote-name`)];
        return [Math.round(glyph.x - time.right), Math.round(name.x - glyph.right)];
      };
      assert.deepEqual(await spacing(''), [5, 5]);
      assert.deepEqual(await spacing('hooked-'), [10, 18]);
      // Sections: 8 from the heading to its rows by default (the section above), the card's 11 through the hook.
      const [header, list] = [await box(page, 'gap-header'), await box(page, 'gap-list')];
      assert.equal(Math.round(list.y - (header.y + header.height)), 11);
      assert.equal(await page.getByTestId('section-header').evaluate((el) => getComputedStyle(el.parentElement!).rowGap), '8px');
      // A pane's foot: its controls at the corners, or centred; 8 x 16 in by default.
      const [centredPane, folder] = [await box(page, 'centered-foot-pane'), await box(page, 'foot-new-folder')];
      assert.ok(Math.abs(folder.x + folder.width / 2 - (centredPane.x + centredPane.width / 2)) <= 1, JSON.stringify({ centredPane, folder }));
      assert.deepEqual(await style(page, 'centered-foot', ['padding-top', 'padding-left']), { 'padding-top': '8px', 'padding-left': '16px' });
      // Compact: it floats over the bottom of the list at the card's inset, only its controls taking the pointer.
      const floating = async () => {
        const [pane, scroll, count, compose] = [await box(page, 'foot-pane'), await box(page, 'foot-scroll'), await box(page, 'foot-count'), await box(page, 'foot-compose')];
        return { pane, scroll, count, compose };
      };
      let g = await floating();
      assert.equal(Math.round(g.scroll.y + g.scroll.height), Math.round(g.pane.y + g.pane.height), 'the list runs under the foot');
      assert.equal(Math.round(g.count.x - g.pane.x), 27);
      assert.equal(Math.round(g.pane.right - g.compose.right), 27);
      assert.equal(Math.round(g.pane.y + g.pane.height - (g.compose.y + g.compose.height)), 24);
      assert.equal((await style(page, 'foot', ['pointer-events']))['pointer-events'], 'none');
      assert.equal((await style(page, 'foot-compose', ['pointer-events']))['pointer-events'], 'auto');
      // Wider: the foot is under the list, which ends above it.
      await page.setViewportSize({ width: 800, height: 900 });
      g = await floating();
      assert.equal((await style(page, 'foot', ['position'])).position, 'static');
      assert.ok(g.scroll.y + g.scroll.height <= g.count.y, JSON.stringify(g));
      await page.close();
    });

    for (const [scheme, canvas, island, blue, teal, orange, mint, violet] of [
      ['light', 'rgb(242, 242, 247)', 'rgb(255, 255, 255)', 'rgb(21 91 163)', 'rgb(0 120 138)', 'rgb(156 78 5)', 'rgb(12 109 112)', 'rgb(129 63 179)'],
      ['dark', 'rgb(28, 28, 34)', 'rgb(40, 40, 46)', 'rgb(130 186 255)', 'rgb(114 214 224)', 'rgb(255 189 122)', 'rgb(111 208 210)', 'rgb(208 162 242)']] as const) {
      await t.test(`${scheme}: a conversation (the Agents card): bubble, author, cards, steps, status and composer`, async () => {
        const page = await open(scheme);
        // Blue and teal tones, and the section header's size as a per-card hook.
        assert.equal((await style(page, 'blue-tile', ['color'])).color, await resolve(page, blue));
        assert.equal((await style(page, 'teal-tile', ['color'])).color, await resolve(page, teal));
        // The Telemetry card's Host and Backend layers: mint and violet, told apart from teal and the purple accent.
        assert.equal((await style(page, 'mint-tile', ['color'])).color, await resolve(page, mint));
        assert.equal((await style(page, 'violet-tile', ['color'])).color, await resolve(page, violet));
        // Caption 1 (12/16) and a monospaced large title (34/41, regular), the Telemetry card's trace ID and call.
        assert.deepEqual(await style(page, 'caption-text', ['font-size', 'line-height', 'font-weight']),
          { 'font-size': '12px', 'line-height': '16px', 'font-weight': '400' });
        const mono = await style(page, 'mono-title-text', ['font-size', 'line-height', 'font-weight', 'font-family']);
        assert.deepEqual({ ...mono, 'font-family': mono['font-family'].split(',')[0].replace(/"/g, '') },
          { 'font-size': '34px', 'line-height': '41px', 'font-weight': '400', 'font-family': 'JetBrains Mono' });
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
        // The defaults keep today's look: 34 pt capsules in 15 pt, 8 apart, a 44 pt hit area; steps in Subheadline.
        const main = await box(page, 'request-main');
        assert.equal(Math.round(main.height), 34);
        assert.equal((await style(page, 'request-main', ['height'], '::before')).height, '44px');
        assert.equal((await style(page, 'request-main', ['font-size']))['font-size'], '15px');
        assert.equal((await style(page, 'step-done', ['font-size']))['font-size'], '15px');
        // The Agents card's values through the chat hooks: 13 pt steps in its green, 15 pt titles, the request's own
        // wash and hairline, 29 pt capsules with 13 pt labels 6 apart, each still 44 pt to touch.
        assert.deepEqual(await style(page, 'hooked-step-done', ['font-size', 'line-height']), { 'font-size': '13px', 'line-height': '18px' });
        assert.equal(await glyph('hooked-step-done'), 'rgb(30, 162, 52)');
        assert.deepEqual(await style(page, 'hooked-plan-title', ['font-size', 'font-weight']), { 'font-size': '15px', 'font-weight': '600' });
        const hooked = await style(page, 'hooked-request', ['background-color', 'border-top-color']);
        assert.deepEqual(hooked, { 'background-color': 'rgb(255, 245, 236)', 'border-top-color': 'rgb(255, 229, 206)' });
        const [small, gray] = [await box(page, 'hooked-request-main'), await box(page, 'hooked-request-gray')];
        assert.equal(Math.round(small.height), 29);
        assert.equal(Math.round(gray.x - small.right), 6);
        assert.equal((await style(page, 'hooked-request-main', ['font-size']))['font-size'], '13px');
        assert.equal((await style(page, 'hooked-request-main', ['height'], '::before')).height, '44px');
        await page.getByTestId('hooked-request-main').scrollIntoViewIfNeeded();
        const hit = await page.getByTestId('hooked-request-main').evaluate((el) => {
          const r = el.getBoundingClientRect(); const x = r.x + r.width / 2;
          return [r.top - 7, r.bottom + 7].every((y) => el.contains(document.elementFromPoint(x, y)));
        });
        assert.ok(hit, 'the 29 pt capsule takes a tap 7 pt above and below it');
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

    await t.test('large titles sit as the cards place them, and from 700 the bar is the iPad cards\' 56 with its contents 5 lower', async () => {
      const page = await open('light');
      const top = async (id: string, of: string) => (await box(page, id)).y - (await box(page, of)).y;
      // Compact: a pane's top large title is 14 lower than a bar's contents (its box 19.5 down, the iPhone cards' baseline
      // about 52 down); one under another bar, or after the shown detail Back, keeps the bar's placement.
      assert.equal(Math.round((await box(page, 'lt-bar')).height), 66);
      assert.equal(await top('lt-title', 'lt-bar'), 19.5);
      const compactBaseline = await top('lt-baseline', 'lt-bar');
      assert.ok(compactBaseline >= 50 && compactBaseline <= 54, `baseline ${compactBaseline}`);
      assert.equal(await top('lt-action', 'lt-bar'), 14 + 4);
      assert.equal(Math.round((await box(page, 'under-bar')).height), 52);
      assert.equal(await top('under-title', 'under-bar'), 5.5);
      assert.equal(Math.round((await box(page, 'detail-bar')).height), 52);
      assert.equal(Math.round((await box(page, 'inline-bar')).height), 52);
      // Regular width: every pane bar is 56 with its contents 5 lower (a title or round button centred 30.5 down), and a
      // pane head's hairline is its last pixel row (55-56, as the Skills, Pages and Notebooks cards draw it).
      await page.setViewportSize({ width: 1032, height: 900 });
      assert.equal(Math.round((await box(page, 'inline-bar')).height), 56);
      assert.equal((await style(page, 'inline-bar', ['border-bottom-width']))['border-bottom-width'], '1px');
      const title = await box(page, 'inline-title');
      assert.equal(await top('inline-title', 'inline-bar'), 5 + (50 - title.height) / 2);
      assert.equal(await top('inline-action', 'inline-bar'), 5 + 3);
      // The top large title: the iPad cards' baseline about 56 down (its box 24 down).
      assert.equal(Math.round((await box(page, 'lt-bar')).height), 70);
      assert.equal(await top('lt-title', 'lt-bar'), 24);
      const regularBaseline = await top('lt-baseline', 'lt-bar');
      assert.ok(regularBaseline >= 54 && regularBaseline <= 58, `baseline ${regularBaseline}`);
      // Under a 56 pt bar (DNS, Keychain, Todos, Agents): the cards' baseline 96-102 under the pane's top.
      const underBaseline = (await box(page, 'under-baseline')).y - (await box(page, 'under-buttons')).y;
      assert.ok(underBaseline >= 96 && underBaseline <= 101, `baseline ${underBaseline}`);
      // The detail Back is hidden from 700, so the inspector's title is at its pane's top edge.
      assert.equal(await top('detail-title', 'detail-bar'), 24);
      // A sheet's bar keeps 52 (no card draws one), and the hooks still set any bar.
      const sheetBar = await page.evaluate(() => {
        const sheet = document.querySelector<HTMLDialogElement>('[data-testid=bar-sheet]')!; sheet.show();
        const h = sheet.querySelector('header')!.getBoundingClientRect().height; sheet.close(); return h;
      });
      assert.equal(sheetBar, 52);
      // A card's own bar height moves only the bar's bottom edge: its contents stay centred 30.5 down (the 60 pt bars the
      // Notes, Agents, Telemetry and Todos builds set).
      await page.getByTestId('inline-pane').evaluate((el) => el.setAttribute('style', '--ui-title-bar-height: 60px'));
      assert.equal(Math.round((await box(page, 'inline-bar')).height), 60);
      assert.equal(await top('inline-action', 'inline-bar'), 1 + (59 - 1 - 44) / 2);
      await page.getByTestId('lt-pane').evaluate((el) => el.setAttribute('style', '--ui-title-bar-large-title-offset: 0px; --ui-title-bar-height: 60px; --ui-title-bar-padding-top: 0px'));
      assert.equal(Math.round((await box(page, 'lt-bar')).height), 60);
      assert.equal(await top('lt-title', 'lt-bar'), 9.5);
      await page.close();
    });

    await t.test('44 pt targets keep their drawing: segmented controls, short capsules, links in reading text, fields in rows', async () => {
      const page = await open('light');
      await page.waitForFunction(() => document.querySelector('[data-testid=plain-segmented]')?.shadowRoot?.querySelector('[role=tab]')
        && document.querySelector('[data-testid=medium-capsule]')?.shadowRoot && document.querySelector('[data-testid=row-field]')?.shadowRoot?.querySelector('input'));
      const hit = (x: number, y: number) => page.evaluate(([px, py]) => {
        let el = document.elementFromPoint(px, py) as HTMLElement | null;
        while (el && !el.dataset.testid) el = el.parentElement;
        return el?.dataset.testid ?? null;
      }, [x, y] as const);
      // Each is drawn as before and reaches 44 pt to touch, centred on its drawing; 2 pt further out misses it.
      for (const id of ['plain-segmented', 'medium-capsule', 'small-capsule', 'prose-link', 'row-field']) {
        await page.getByTestId(id).scrollIntoViewIfNeeded();
        const b = await box(page, id);
        assert.ok(b.height < 44, `${id} is drawn ${b.height} tall`);
        const reach = (44 - b.height) / 2;
        const x = b.x + b.width / 2;
        assert.equal(await hit(x, b.y - reach + 1), id, `${id} above`);
        assert.equal(await hit(x, b.y + b.height + reach - 1), id, `${id} below`);
        assert.notEqual(await hit(x, b.y - reach - 2), id, `${id} beyond`);
      }
      // The default control keeps its drawn 26 pt (the Containers card's Logs and Details).
      await page.getByTestId('plain-segmented').scrollIntoViewIfNeeded();
      assert.equal(Math.round((await box(page, 'plain-segmented')).height), 26);
      // A press in the reach does what a press on the control does: the segment under it, the field starts editing.
      const seg = await box(page, 'plain-segmented');
      await page.mouse.click(seg.x + seg.width / 4, seg.y - 5);
      assert.equal(await page.getByTestId('plain-segmented').evaluate((el) => (el as unknown as { selectedSegmentIndex: number }).selectedSegmentIndex), 0);
      await page.getByTestId('row-field').scrollIntoViewIfNeeded();
      const field = await box(page, 'row-field');
      await page.mouse.click(field.x + field.width / 2, field.y - 8);
      assert.equal(await page.getByTestId('row-field').evaluate((el) => el.shadowRoot!.activeElement?.localName ?? null), 'input');
      // The reach stays under what it surrounds: a press on the text reaches the input, one on a segment the segment.
      const inner = (id: string) => page.getByTestId(id).evaluate((el) => {
        const r = el.getBoundingClientRect(); const hitEl = el.shadowRoot!.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
        return (hitEl?.closest('input, [role=tab]') as HTMLElement | null)?.localName ?? null;
      });
      assert.equal(await inner('row-field'), 'input');
      await page.getByTestId('list-search').scrollIntoViewIfNeeded();
      assert.equal(await inner('list-search'), 'input');
      await page.getByTestId('plain-segmented').scrollIntoViewIfNeeded();
      assert.equal(await inner('plain-segmented'), 'button');
      // Without fleet-base (a control in a shadow root), the segmented control and field have no reach past their drawing.
      const plain = await page.evaluate(async () => {
        const host = document.createElement('div');
        document.querySelector('ui-window')!.append(host);
        const root = host.attachShadow({ mode: 'open' });
        const segmented = document.createElement('ui-segmented-control') as HTMLElement & { updateComplete: Promise<unknown>; items: unknown };
        segmented.items = 'A,B';
        const text = document.createElement('ui-text-field') as HTMLElement & { updateComplete: Promise<unknown> };
        root.append(segmented, text);
        await segmented.updateComplete; await text.updateComplete;
        return [segmented, text].map((el) => Math.round(parseFloat(getComputedStyle(el, '::before').height) - el.getBoundingClientRect().height));
      });
      assert.deepEqual(plain, [0, 0]);
      await page.close();
    });

    await t.test('a segmented control is one Tab stop: its selected segment', async () => {
      const page = await open('light');
      await page.waitForFunction(() => document.querySelector('[data-testid=plain-segmented]')?.shadowRoot?.querySelector('[role=tab]'));
      assert.equal(await page.getByTestId('plain-segmented').getAttribute('tabindex'), null);
      await page.getByTestId('before-tabs').focus();
      await page.keyboard.press('Tab');
      const focused = () => page.evaluate(() => {
        const a = document.activeElement as HTMLElement | null;
        return { host: a?.dataset.testid ?? null, segment: (a?.shadowRoot?.activeElement as HTMLElement | null)?.dataset.index ?? null };
      });
      assert.deepEqual(await focused(), { host: 'plain-segmented', segment: '1' });
      // Shift-Tab leaves it in one step too; focusing the control focuses its selected segment.
      await page.keyboard.press('Shift+Tab');
      assert.equal((await focused()).host, 'before-tabs');
      await page.getByTestId('plain-segmented').evaluate((el) => (el as HTMLElement).focus());
      assert.deepEqual(await focused(), { host: 'plain-segmented', segment: '1' });
      await page.close();
    });

    await t.test('island rows take a card\'s height; the icon tile; an inspector\'s header and the large destructive capsule', async () => {
      const page = await open('light');
      // Island and value rows: 44 by default, the hook's value on a card.
      assert.equal((await style(page, 'value-row', ['min-height']))['min-height'], '44px');
      assert.equal((await style(page, 'setting', ['min-height']))['min-height'], '44px');
      assert.equal(Math.round((await box(page, 'tall-value')).height * 2) / 2, 57.5);
      assert.equal(Math.round((await box(page, 'tall-row')).height * 2) / 2, 57.5);
      // A field as a value fills the row after its key.
      const [row, field] = [await box(page, 'field-row'), await box(page, 'row-field')];
      assert.ok(Math.abs(field.right - (row.right - 16)) <= 1, JSON.stringify({ row, field }));
      // The icon tile: 29 pt, 10 pt corners, a 13 % wash of the tint with the glyph in it; a tone and the hooks.
      await page.waitForFunction(() => document.querySelector('[data-testid=icon-tile-hooked]')?.shadowRoot?.querySelector('ui-image-view'));
      const tile = await style(page, 'icon-tile', ['width', 'height', 'border-top-left-radius', 'color', 'background-color']);
      assert.deepEqual([tile.width, tile.height, tile['border-top-left-radius'], tile.color], ['29px', '29px', '10px', 'rgb(0, 99, 108)']);
      assert.equal(tile['background-color'], await resolve(page, 'color-mix(in srgb, rgb(0 99 108) 13%, transparent)'));
      const hooked = await style(page, 'icon-tile-hooked', ['width', 'border-top-left-radius', 'color']);
      assert.deepEqual(hooked, { width: '54px', 'border-top-left-radius': '14px', color: 'rgb(0, 107, 80)' });
      assert.equal(await page.getByTestId('icon-tile').getAttribute('aria-hidden'), 'true');
      const glyph = await page.getByTestId('icon-tile-hooked').evaluate((el) => {
        const g = el.shadowRoot!.querySelector('ui-image-view')!; const r = g.getBoundingClientRect(); const t = el.getBoundingClientRect();
        return { pointSize: (g as unknown as { pointSize: number }).pointSize, dx: r.x + r.width / 2 - (t.x + t.width / 2), dy: r.y + r.height / 2 - (t.y + t.height / 2) };
      });
      assert.equal(glyph.pointSize, 28);
      assert.ok(Math.abs(glyph.dx) <= 1 && Math.abs(glyph.dy) <= 1, JSON.stringify(glyph));
      // The inspector's header: a 52 pt tile, the name in Title 2 beside it from the top, the pill at the trailing edge.
      const [header, itile, name, pill] = await Promise.all(['inspector', 'inspector-tile', 'inspector-title', 'inspector-pill'].map((id) => box(page, id)));
      assert.deepEqual([itile.width, itile.height, itile.y - header.y, name.y - header.y, pill.y - header.y], [52, 52, 0, 0, 0]);
      assert.equal(name.x - (itile.x + itile.width), 12);
      assert.ok(Math.abs(pill.right - header.right) <= 0.5);
      assert.deepEqual(await style(page, 'inspector-title', ['font-size', 'line-height', 'font-weight']), { 'font-size': '22px', 'line-height': '28px', 'font-weight': '600' });
      assert.match((await style(page, 'mono', ['font-family']))['font-family'], /^"?JetBrains Mono"?, ui-monospace/);
      // Stacked (DNS, Keychain): the tile over the name, in Title 1, the card's tile size through the hooks.
      const [stile, sname] = [await box(page, 'stacked-tile'), await box(page, 'stacked-title')];
      assert.deepEqual([stile.width, sname.y - (stile.y + stile.height), sname.x - stile.x], [54, 8, 0]);
      assert.equal((await style(page, 'stacked-tile', ['border-top-left-radius']))['border-top-left-radius'], '14px');
      assert.deepEqual(await style(page, 'stacked-title', ['font-size', 'font-weight']), { 'font-size': '28px', 'font-weight': '700' });
      // The large destructive capsule (DNS, Keychain): 52 tall, Body, 20 in, in the red on its wash.
      const destructive = await style(page, 'destructive', ['height', 'font-size', 'padding-left', 'color', 'border-top-left-radius']);
      assert.deepEqual(destructive, { height: '52px', 'font-size': '17px', 'padding-left': '20px', color: 'rgb(165, 36, 54)', 'border-top-left-radius': '999px' });
      // The detail stack: groups 16 apart, 4 16 24 in.
      assert.deepEqual(await style(page, 'detail-stack', ['row-gap', 'padding-top', 'padding-left', 'padding-bottom']),
        { 'row-gap': '16px', 'padding-top': '4px', 'padding-left': '16px', 'padding-bottom': '24px' });
      await page.close();
    });

    await t.test('a list pane\'s head, its stack and a sidebar\'s content', async () => {
      const page = await open('light');
      await page.waitForFunction(() => document.querySelector('[data-testid=list-search]')?.shadowRoot?.querySelector('input'));
      const [pane, header, summary, search] = await Promise.all(['list-pane', 'list-header', 'list-summary', 'list-search'].map((id) => box(page, id)));
      // The count in Subheadline, secondary; the search field 8 under it filling the width; both 16 in.
      assert.deepEqual(await style(page, 'list-summary', ['font-size', 'line-height', 'color']), { 'font-size': '15px', 'line-height': '20px', color: 'rgb(81, 92, 112)' });
      assert.deepEqual([summary.x - pane.x, search.x - pane.x, pane.right - search.right, search.y - (summary.y + summary.height)], [16, 16, 16, 8]);
      assert.equal(Math.round(search.height), 44);
      assert.equal(Math.round(header.y + header.height - (search.y + search.height)), 8);
      assert.deepEqual(await style(page, 'list-stack', ['row-gap', 'padding-left', 'padding-bottom']), { 'row-gap': '8px', 'padding-left': '16px', 'padding-bottom': '24px' });
      // A sidebar's rows 12 in from its pane, 4 under its top.
      const [side, sideRow] = [await box(page, 'sidebar-pane'), await box(page, 'sidebar-row')];
      assert.deepEqual([sideRow.x - side.x, side.right - sideRow.right, sideRow.y - side.y], [12, 12, 4]);
      await page.close();
    });

    await t.test('the symbols several apps registered draw from the kit once registerFleetSymbols() runs', async () => {
      const page = await open('light');
      const result = await page.evaluate(async () => {
        const { registerFleetSymbols, fleetSymbolSources } = await import('/dist/foundation/fleet-symbols.js');
        const { hasSymbol, registerSymbols } = await import('/dist/foundation/symbols.js');
        const before = hasSymbol('point.3.connected.trianglepath.dotted');
        // An app's own drawing for a name wins.
        registerSymbols({ waveform: { svg: '<rect width="10" height="10"/>', viewBox: '0 0 10 10' } });
        const registered = registerFleetSymbols();
        const view = document.createElement('ui-image-view') as HTMLElement & { updateComplete: Promise<unknown> };
        view.setAttribute('image', 'play.circle.fill');
        document.querySelector('ui-window')!.append(view);
        await view.updateComplete;
        const drawn = !!view.shadowRoot?.querySelector('svg path');
        view.remove();
        return { before, registered, names: Object.keys(fleetSymbolSources), after: Object.keys(fleetSymbolSources).every((n) => hasSymbol(n)), drawn };
      });
      assert.equal(result.before, false);
      assert.ok(result.after);
      assert.ok(result.drawn);
      assert.ok(!result.registered.includes('waveform'));
      assert.deepEqual(result.registered, result.names.filter((n: string) => n !== 'waveform'));
      for (const name of ['point.3.connected.trianglepath.dotted', 'play.circle.fill', 'pause.circle.fill', 'stop.circle.fill',
        'questionmark.circle.fill', 'macwindow', 'cube', 'desktopcomputer', 'externaldrive', 'circle.dashed', 'bookmark', 'play.circle']) {
        assert.ok(result.names.includes(name), name);
      }
      await page.close();
    });

    await t.test('a pane reaches the window edges under the safe areas, its content clear of them', async () => {
      const page = await open('light');
      await page.setViewportSize({ width: 390, height: 844 });
      const r = await page.evaluate(() => {
        const ws = document.createElement('main');
        ws.className = 'ui-workspace ui-workspace--no-detail show-primary';
        ws.style.cssText = '--ui-safe-area-top: 47px; --ui-safe-area-bottom: 34px';
        ws.innerHTML = '<aside class="ui-workspace-primary ui-workspace-pane"><div class="ui-workspace-scroll"><p style="margin:0">Row</p></div></aside>';
        document.querySelector('ui-window')!.append(ws);
        const pane = ws.querySelector('aside')!, scroll = ws.querySelector('.ui-workspace-scroll')!;
        const out = { ws: ws.getBoundingClientRect().toJSON(), pane: pane.getBoundingClientRect().toJSON(),
          scroll: scroll.getBoundingClientRect().toJSON() };
        ws.remove();
        return out;
      });
      assert.equal(r.pane.top, r.ws.top);
      assert.equal(r.pane.bottom, r.ws.bottom);
      assert.equal(r.scroll.top, r.ws.top + 47);
      assert.equal(r.scroll.bottom, r.ws.bottom - 34);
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
      // Let the resize to 800 settle before following, so its late event can't publish a stale height.
      await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))));
      await page.evaluate(async () => {
        const { followVisualViewport } = await import('/dist/foundation/visual-viewport.js');
        (window as unknown as { stopFollowing: () => void }).stopFollowing = followVisualViewport();
      });
      assert.equal(await page.evaluate(() => document.documentElement.style.getPropertyValue('--ui-window-height')), '');
      await page.setViewportSize({ width: 480, height: 600 });
      await page.waitForFunction(() => visualViewport!.height === 600
        && document.documentElement.style.getPropertyValue('--ui-window-height') === '600px');
      assert.equal(await height(), 600);
      // A keyboard's shorter visible height, as the helper publishes it, sizes the window.
      await page.evaluate(() => document.documentElement.style.setProperty('--ui-window-height', '420px'));
      assert.equal(await height(), 420);
      await page.evaluate(() => (window as unknown as { stopFollowing: () => void }).stopFollowing());
      assert.equal(await page.evaluate(() => document.documentElement.style.getPropertyValue('--ui-window-height')), '');
      assert.equal(await height(), 600);
      await page.close();
    });

    /** Adds markup over the window's top (the page does not scroll) and waits for its Kit elements to render. */
    const inject = async (page: Page, html: string, css = '') => {
      await page.evaluate(async ([markup, sheet]) => {
        const host = document.createElement('div');
        host.style.cssText = 'position: fixed; z-index: 30; inset: 0 0 auto 0; display: grid; justify-items: start; background: var(--fleet-background-grouped)';
        host.innerHTML = (sheet ? `<style>${sheet}</style>` : '') + markup;
        document.querySelector('ui-window')!.append(host);
        await Promise.all([...host.querySelectorAll('*')].map((el) => (el as unknown as { updateComplete?: Promise<unknown> }).updateComplete));
        await document.fonts.ready;
      }, [html, css] as const);
    };

    await t.test('an inspector: title, tile and islands share one side inset, 22 from 700 (the Containers, Processes, Services, DNS and Keychain cards)', async () => {
      const page = await open('light');
      await inject(page, `
        <section class="ui-workspace-detail ui-workspace-pane" style="width: 458px" data-testid="insp">
          <header class="ui-title-bar"><h2 class="ui-title-bar-title" data-testid="insp-title">Container</h2>
            <div class="ui-title-bar-actions"><button class="ui-toolbar-icon ui-toolbar-icon--glass" type="button" aria-label="More" data-testid="insp-more"></button></div></header>
          <div class="ui-workspace-scroll ui-detail-stack" data-testid="insp-stack">
            <header class="ui-inspector-header"><span class="ui-list-icon-tile ui-list-icon-tile--tinted" data-testid="insp-tile"></span>
              <div class="ui-list-content"><h3 class="ui-inspector-header-title">app-gateway</h3></div></header>
            <section class="ui-section"><h3 class="ui-section-header">Usage</h3>
              <ul class="ui-list ui-list--inset-grouped" data-testid="insp-island"><li class="ui-list-row">CPU</li></ul></section>
          </div>
        </section>
        <section class="ui-workspace-detail ui-workspace-pane" style="width: 458px" data-testid="reader">
          <header class="ui-title-bar"><h2 class="ui-title-bar-title ui-title-bar-title--inline" data-testid="reader-title">Site</h2></header>
          <div class="ui-detail-stack" style="--ui-detail-stack-padding: 26px 20px 24px" data-testid="reader-stack"></div>
        </section>
        <div class="ui-detail-stack" data-testid="list-stack-outside"></div>`);
      const insets = async () => {
        const pane = await box(page, 'insp');
        const [title, more, tile, island] = await Promise.all(['insp-title', 'insp-more', 'insp-tile', 'insp-island'].map((id) => box(page, id)));
        return { title: title.x - pane.x, more: pane.right - more.right, tile: tile.x - pane.x, island: island.x - pane.x, islandEnd: pane.right - island.right };
      };
      // Compact: the phone cards' 16.
      assert.deepEqual(await insets(), { title: 16, more: 16, tile: 16, island: 16, islandEnd: 16 });
      // From 700: the iPad cards' 22 on both sides, for the title, its round More, the tile and the islands.
      await page.setViewportSize({ width: 1032, height: 900 });
      assert.deepEqual(await insets(), { title: 22, more: 22, tile: 22, island: 22, islandEnd: 22 });
      // Only an inspector's large-title bar moves: an inline title (Pages', Skills') keeps the bar's 16, and a card's own
      // --ui-detail-stack-padding keeps its sides; a stack outside the detail pane keeps 16.
      assert.equal((await box(page, 'reader-title')).x - (await box(page, 'reader')).x, 16);
      assert.equal((await style(page, 'reader-stack', ['padding-left']))['padding-left'], '20px');
      assert.equal((await style(page, 'list-stack-outside', ['padding-left']))['padding-left'], '16px');
      // One hook moves both; the top and bottom are hooks of their own.
      await page.getByTestId('insp').evaluate((el) => el.setAttribute('style',
        'width: 458px; --ui-detail-inset: 20px; --ui-detail-stack-padding-top: 14.5px; --ui-detail-stack-padding-bottom: 32px'));
      assert.deepEqual(await insets(), { title: 20, more: 20, tile: 20, island: 20, islandEnd: 20 });
      assert.deepEqual(await style(page, 'insp-stack', ['padding-top', 'padding-bottom']), { 'padding-top': '14.5px', 'padding-bottom': '32px' });
      await page.close();
    });

    await t.test('monospaced values: at the row\'s 15/20 in a value row or as .ui-mono-value, whatever font an app class sets; 13 in a footnote', async () => {
      const page = await open('light');
      await inject(page, `
        <dl class="ui-list ui-list--inset-grouped" style="width: 400px">
          <div class="ui-list-row ui-list-row--value"><dt class="ui-list-key">Executable</dt>
            <dd class="ui-list-value ui-list-value--mono" data-testid="mono-value">/opt/atlas/indexer</dd></div>
          <div class="ui-list-row ui-list-row--value"><dt class="ui-list-key">Arguments</dt>
            <dd class="ui-list-value ui-list-value--mono app-font" data-testid="mono-value-app">--every 60</dd></div></dl>
        <ul class="ui-list ui-list--inset-grouped" style="width: 400px">
          <li><button class="ui-list-row" type="button"><span class="ui-list-content ui-mono-value app-font" data-testid="mono-row">2001:db8::10</span></button></li>
          <li class="ui-list-row"><span class="ui-list-content ui-list-value--mono" data-testid="mono-command">/opt/atlas/indexer --watch</span></li>
          <li class="ui-list-row"><span class="ui-list-content"><span class="ui-list-footnote"><span class="ui-list-value--mono" data-testid="mono-footnote">192.0.2.10</span></span></span></li></ul>
        <p class="app-font"><span class="ui-mono app-font" data-testid="mono-face">caddy:2.9</span></p>
        <dl class="ui-list ui-list--inset-grouped" style="width: 400px; --ui-mono-value-font: 400 17px/22px var(--fleet-font-family-mono)">
          <div class="ui-list-row ui-list-row--value"><dt class="ui-list-key">Program</dt>
            <dd class="ui-list-value ui-list-value--mono" data-testid="mono-hooked">/usr/bin/a</dd></div></dl>`,
        // An app's own class setting the type with the shorthand, declared after the Kit's.
        '.app-font { font: var(--fleet-font-footnote); }');
      const type = (id: string) => style(page, id, ['font-size', 'line-height', 'font-family']);
      const mono = (t: Record<string, string>) => /^"?JetBrains Mono"?,/.test(t['font-family']);
      for (const id of ['mono-value', 'mono-value-app', 'mono-row']) {
        const t = await type(id);
        assert.deepEqual([t['font-size'], t['line-height'], mono(t)], ['15px', '20px', true], `${id}: ${t['font-family']}`);
      }
      // The card's advance: 9 pt a character at 15 (JetBrains Mono's 0.6 em; the cards' SF Mono 9.25).
      const width = (await box(page, 'mono-value')).width;
      assert.ok(Math.abs(width - 18 * 9) <= 1, `width ${width}`);
      // A command and a footnote's address stay Footnote.
      for (const id of ['mono-command', 'mono-footnote']) assert.equal((await type(id))['font-size'], '13px', id);
      // .ui-mono keeps the monospaced face under an app class's font shorthand, at the size that class sets.
      const face = await type('mono-face');
      assert.deepEqual([face['font-size'], mono(face)], ['13px', true]);
      // A card's own size, through the hook.
      const hooked = await type('mono-hooked');
      assert.deepEqual([hooked['font-size'], hooked['line-height'], mono(hooked)], ['17px', '22px', true]);
      await page.close();
    });

    await t.test('sidebar rows: the glyph centred 20 in and the title 42, the count 12 from the end; glyph column, gap and header hooks', async () => {
      const page = await open('light');
      const row = (id: string, style = '') => `<li><button class="ui-list-row ui-list-row--sidebar" type="button" style="${style}" data-testid="${id}">
        <span class="ui-list-media" data-testid="${id}-glyph"><ui-image-view image="folder" point-size="17" tint-color="currentColor"></ui-image-view></span>
        <span class="ui-list-title" data-testid="${id}-title">All Items</span><span class="ui-list-secondary" data-testid="${id}-count">6</span></button></li>`;
      await inject(page, `
        <nav class="ui-workspace-primary ui-workspace-pane" style="display: flex; width: 220px" data-testid="side">
          <div class="ui-sidebar-content" data-testid="side-content">
            <ul class="ui-list">${row('side-row')}${row('side-own', '--ui-list-sidebar-glyph-width: auto; --ui-list-sidebar-glyph-gap: 6px')}
              ${row('side-padded', '--ui-list-sidebar-row-padding: 7px 20px')}</ul>
            <section class="ui-section"><h3 class="ui-section-header" data-testid="side-header">Accounts</h3></section>
            <section class="ui-section" style="--ui-sidebar-header-inset: 21px"><h3 class="ui-section-header" data-testid="side-header-hooked">Activity</h3></section>
            <section class="ui-section" style="--ui-section-header-inset: 4px"><h3 class="ui-section-header" data-testid="side-header-own">Compose Stacks</h3></section>
          </div></nav>`);
      const geometry = async (id: string) => {
        const [r, g, t, c] = await Promise.all([id, `${id}-glyph`, `${id}-title`, `${id}-count`].map((x) => box(page, x)));
        const glyph = await page.getByTestId(`${id}-glyph`).locator('ui-image-view').evaluate((el) => {
          const b = el.getBoundingClientRect(); return { x: b.x, width: b.width };
        });
        return { glyphCentre: glyph.x + glyph.width / 2 - r.x, glyphWidth: glyph.width, column: g.width, title: t.x - r.x, count: r.right - c.right };
      };
      const d = await geometry('side-row');
      assert.deepEqual([d.glyphCentre, d.column, d.title, d.count], [20, 24, 42, 12]);
      // The glyph's own width, then the card's gap (the DNS and Keychain cards).
      const own = await geometry('side-own');
      assert.equal(own.column, own.glyphWidth);
      assert.equal(own.title, 8 + own.glyphWidth + 6);
      // A card's own row padding still places the column (the Notes card's 20).
      const padded = await geometry('side-padded');
      assert.deepEqual([padded.glyphCentre, padded.title], [32, 54]);
      // Group headings 10 in from where the rows' washes start; the hook, and an inset an app already sets, win.
      const content = await box(page, 'side-content');
      const rowX = (await box(page, 'side-row')).x;
      assert.equal(rowX - content.x, 12);
      assert.equal((await style(page, 'side-header', ['padding-left']))['padding-left'], '10px');
      assert.equal((await style(page, 'side-header-hooked', ['padding-left']))['padding-left'], '21px');
      assert.equal((await style(page, 'side-header-own', ['padding-left']))['padding-left'], '4px');
      await page.close();
    });

    await t.test('a row with a trailing control: the row under it, its text clear of it, the control after it in Tab order and a 44 pt target', async () => {
      const page = await open('light');
      await page.evaluate(() => { (window as unknown as { rowPresses: number }).rowPresses = 0; });
      await inject(page, `
        <ul class="ui-list ui-list--grouped ui-list--grouped-media" style="width: 360px" data-testid="trailing-list">
          <li class="ui-list-trailing" data-testid="trailing-item">
            <button class="ui-list-row ui-list-row--media" type="button" aria-current="true" data-testid="trailing-row" onclick="window.rowPresses++">
              <span class="ui-list-icon-tile ui-list-icon-tile--tinted"></span>
              <span class="ui-list-content"><span class="ui-list-title" data-testid="trailing-title">app-gateway-with-a-long-name-that-runs-on</span></span></button>
            <ui-switch class="ui-list-trailing-control" aria-label="Run app-gateway" data-testid="trailing-switch"></ui-switch></li>
          <li class="ui-list-trailing" style="--ui-list-trailing-inset: 10px" data-testid="trailing-item-2">
            <button class="ui-list-row" type="button" data-testid="trailing-row-2"><span class="ui-list-content">cache</span></button>
            <button class="ui-list-trailing-control ui-toolbar-icon" type="button" aria-label="Info" data-testid="trailing-button">i</button></li>
        </ul>`);
      const [item, row, sw, title] = await Promise.all(['trailing-item', 'trailing-row', 'trailing-switch', 'trailing-title'].map((id) => box(page, id)));
      // The row spans the item, so its wash runs under the switch; its text stops 4 short of the switch's column.
      assert.deepEqual([row.x, row.width], [item.x, item.width]);
      assert.equal((await style(page, 'trailing-row', ['padding-right']))['padding-right'], '83px');
      assert.ok(title.right <= sw.x - 4 + 0.5, JSON.stringify({ title, sw }));
      // The switch: 16 from the trailing edge, centred on the row, over it.
      assert.equal(Math.round(item.right - sw.right), 16);
      assert.ok(Math.abs(sw.y + sw.height / 2 - (row.y + row.height / 2)) <= 0.5);
      // Another control: a 44 pt column at a card's inset.
      const [item2, button] = [await box(page, 'trailing-item-2'), await box(page, 'trailing-button')];
      assert.equal((await style(page, 'trailing-row-2', ['padding-right']))['padding-right'], '58px');
      assert.deepEqual([Math.round(item2.right - button.right), button.width, button.height], [10, 44, 44]);
      // Tab order: the row, then its control.
      await page.getByTestId('trailing-row').focus();
      await page.keyboard.press('Tab');
      assert.equal(await page.evaluate(() => (document.activeElement as HTMLElement).dataset.testid), 'trailing-switch');
      // A press on the switch, or 7 pt above its drawing, toggles it and not the row; a press on the row's text opens the row.
      const hit = (x: number, y: number) => page.evaluate(([px, py]) => (document.elementFromPoint(px, py)?.closest('[data-testid]') as HTMLElement | null)?.dataset.testid ?? null, [x, y] as const);
      assert.equal(await hit(sw.x + sw.width / 2, sw.y - 7), 'trailing-switch');
      assert.equal(await hit(sw.x + sw.width / 2, sw.y + sw.height + 7), 'trailing-switch');
      const before = await page.getByTestId('trailing-switch').getAttribute('aria-checked');
      await page.mouse.click(sw.x + sw.width / 2, sw.y + sw.height / 2);
      await page.waitForFunction((b) => document.querySelector('[data-testid=trailing-switch]')!.getAttribute('aria-checked') !== b, before);
      assert.equal(await page.evaluate(() => (window as unknown as { rowPresses: number }).rowPresses), 0);
      await page.mouse.click(row.x + 80, row.y + row.height / 2);
      assert.equal(await page.evaluate(() => (window as unknown as { rowPresses: number }).rowPresses), 1);
      await page.close();
    });

    for (const scheme of ['light', 'dark'] as const) {
      await t.test(`${scheme}: every focus ring stands 3:1 against the canvas, islands, washes and tinted capsules, for every app's accent`, async () => {
        const page = await open(scheme);
        // tsx names the helpers declared inside page.evaluate(); give the page the helper it calls.
        await page.evaluate('self.__name = (f) => f');
        await inject(page, `<section data-testid="ring-host">
          <button class="ui-list-row" type="button" data-testid="ring-native">Row</button>
          <ui-button configuration="plain" image="magnifyingglass" tint-color="var(--ui-list-secondary)" class="ui-toolbar-icon" data-testid="ring-glyph"></ui-button>
          <ui-switch data-testid="ring-switch"></ui-switch>
          <button class="ui-action-button ui-action-button--prominent" type="button" data-testid="ring-prominent">Start</button>
          <i data-testid="ring-probe" style="color: var(--ui-focus-ring)"></i></section>`);
        // The accents the apps' cards use (light, dark), the Kit's default first.
        const accents = [['#0066cc', '#409cff'], ['#00636c', '#87d7d9'], ['#00c3d0', '#00d2e0'], ['#764800', '#ffcb71'], ['#08745f', '#7fd3bf'],
          ['#4640ab', '#b0a9ff'], ['#5e53f5', '#b8aefc'], ['#2659c7', '#93b8ff'], ['#145ba8', '#82baff'], ['#503bb0', '#c1b2ff'],
          ['#6437a8', '#c8a7ff'], ['#5549f3', '#b3a7ff'], ['#6155f5', '#b8aefc'], ['#005db5', '#70b6ff']];
        const surfaces = scheme === 'light' ? ['#ffffff', '#f2f2f7'] : ['#28282e', '#1c1c22', '#2c2c33'];
        const ringOf = async (id: string) => {
          if (id === 'ring-native' || id === 'ring-prominent') {
            await page.getByTestId(id).focus();
            return page.getByTestId(id).evaluate((el) => getComputedStyle(el).outlineColor);
          }
          await page.getByTestId(id).evaluate((el) => (el as HTMLElement).focus());
          return page.getByTestId(id).evaluate((el) => getComputedStyle(el.shadowRoot!.querySelector(el.localName === 'ui-switch' ? '.track' : '.content')!).outlineColor);
        };
        const lowest = await page.evaluate(([list, surfaceList]) => {
          const cv = document.createElement('canvas'); cv.width = cv.height = 1;
          const g = cv.getContext('2d', { willReadFrequently: true })!;
          const paint = (c: string, under = '#808080') => { g.fillStyle = under; g.fillRect(0, 0, 1, 1); g.fillStyle = c; g.fillRect(0, 0, 1, 1); return [...g.getImageData(0, 0, 1, 1).data].slice(0, 3); };
          const lum = (rgb: number[]) => { const [r, gg, b] = rgb.map((v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * gg + 0.0722 * b; };
          const ratio = (a: number[], b: number[]) => { const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m); return (x + 0.05) / (y + 0.05); };
          const win = document.querySelector('ui-window')!;
          const probe = document.querySelector<HTMLElement>('[data-testid=ring-probe]')!;
          const out: [string, number][] = [];
          for (const [light, dark] of list) {
            win.setAttribute('tint-color', `light-dark(${light}, ${dark})`);
            const ring = paint(getComputedStyle(probe).color);
            const tint = getComputedStyle(win).getPropertyValue('--ui-tint');
            const base = surfaceList[0];
            // The surfaces, a selected row's 12 % wash and a tinted capsule's 20 % wash.
            probe.style.backgroundColor = `color-mix(in srgb, ${tint} 12%, ${base})`; const wash = getComputedStyle(probe).backgroundColor;
            probe.style.backgroundColor = `color-mix(in srgb, ${tint} 20%, ${base})`; const capsule = getComputedStyle(probe).backgroundColor;
            const backs = [...surfaceList, wash, capsule].map((c) => paint(c));
            out.push([light, Math.min(...backs.map((b) => ratio(ring, b)))]);
          }
          return out;
        }, [accents, surfaces] as const);
        for (const [accent, contrast] of lowest) assert.ok(contrast >= 3, `${scheme} ${accent}: ${contrast.toFixed(2)}:1`);
        // The rings the Kit draws are that colour: a native control's, a Kit button's with a grey glyph tint of its own
        // (Pages' Search, 2.25:1 before), the switch's, a filled capsule's (outside the capsule).
        await page.evaluate(() => document.querySelector('ui-window')!.setAttribute('tint-color', 'light-dark(#00c3d0, #00d2e0)'));
        const expected = await page.getByTestId('ring-probe').evaluate((el) => getComputedStyle(el).color);
        for (const id of ['ring-native', 'ring-glyph', 'ring-switch', 'ring-prominent']) assert.equal(await ringOf(id), expected, id);
        assert.equal((await style(page, 'ring-prominent', ['outline-offset']))['outline-offset'], '2px');
        await page.close();
      });
    }

    await t.test('a pane foot band at the card\'s height (the Todos cards\' 43), its controls still 44 pt targets', async () => {
      const page = await open('light');
      await inject(page, `
        <section class="ui-workspace-pane" style="width: 300px; --ui-workspace-pane-foot-padding: 4px 16px; --ui-workspace-pane-foot-height: 43px" data-testid="band-pane">
          <footer class="ui-workspace-pane-foot" data-testid="band"><button class="ui-toolbar-back" type="button" data-testid="band-button">New List</button></footer></section>
        <section class="ui-workspace-pane" style="width: 300px; --ui-workspace-pane-foot-padding: 4px 16px" data-testid="band-pane-default">
          <footer class="ui-workspace-pane-foot" data-testid="band-default"><button class="ui-toolbar-back" type="button">New List</button></footer></section>`);
      const [band, button] = [await box(page, 'band'), await box(page, 'band-button')];
      assert.equal(band.height, 43);
      assert.equal(button.height, 44);
      assert.equal(button.y + button.height / 2, band.y + band.height / 2);
      assert.equal((await style(page, 'band', ['padding-left']))['padding-left'], '16px');
      // Without the hook: the controls and the padding (4 + 44 + 4).
      assert.equal((await box(page, 'band-default')).height, 52);
      await page.close();
    });

    await t.test('a masked value: the Keychain card\'s eight 7 pt dots at a 10.5 pt pitch, whatever the face', async () => {
      // At 2x, as on the iPad card.
      const page = await browser.newPage({ viewport: { width: 480, height: 900 }, deviceScaleFactor: 2 });
      await page.goto(url);
      await page.waitForFunction(() => customElements.get('ui-switch'));
      await inject(page, `
        <ul class="ui-list ui-list--inset-grouped" style="width: 400px; --ui-list-inset-grouped-row-min-height: 57.5px">
          <li class="ui-list-row" data-testid="masked-row"><span class="ui-list-content">Password</span>
            <span class="ui-masked-value" role="img" aria-label="Password hidden" data-testid="masked">●●●●●●●●</span></li></ul>
        <p style="font-size: 17px" data-testid="masked-text">Password <span class="ui-masked-value" role="img" aria-label="Password hidden" style="--ui-masked-value-count: 4" data-testid="masked-inline"></span></p>`);
      const [masked, row] = [await box(page, 'masked'), await box(page, 'masked-row')];
      assert.deepEqual([masked.width, masked.height], [80.5, 7]);
      assert.ok(Math.abs(masked.y + masked.height / 2 - (row.y + row.height / 2)) <= 0.5);
      assert.equal((await box(page, 'masked-inline')).width, 3 * 10.5 + 7);
      // The dots as drawn, at 2x: eight runs of ink 14 px wide (7 pt), 21 px (10.5 pt) apart, the text not drawn.
      const shot = PNG.sync.read(await page.getByTestId('masked').screenshot({ scale: 'device' }));
      const scale = shot.width / masked.width;
      const y = Math.floor(shot.height / 2);
      const dark = (x: number) => shot.data[(y * shot.width + x) * 4] < 128;
      const runs: [number, number][] = [];
      for (let x = 0; x < shot.width; x++) {
        if (dark(x) && (x === 0 || !dark(x - 1))) runs.push([x, x]);
        if (dark(x)) runs[runs.length - 1][1] = x;
      }
      assert.equal(runs.length, 8, JSON.stringify(runs));
      for (const [i, [start, end]] of runs.entries()) {
        assert.ok(Math.abs(start / scale - i * 10.5) <= 1, `dot ${i} at ${start / scale}`);
        assert.ok(Math.abs((end - start + 1) / scale - 7) <= 1, `dot ${i} ${(end - start + 1) / scale} wide`);
      }
      await page.close();
    });

    await t.test('a loading skeleton takes the box of the row it stands for, so nothing moves when the rows land', async () => {
      const page = await open('light');
      const same = async (real: string, skeleton: string, keys: (keyof Awaited<ReturnType<typeof box>>)[], label: string) => {
        const [a, b] = [await box(page, real), await box(page, skeleton)];
        for (const key of keys) assert.ok(Math.abs(a[key] - b[key]) <= 0.5, `${label} ${key}: ${a[key]} vs ${b[key]}`);
      };
      // Pairs sit in the same grid row: compare their heights, and their insets from the pair's own left edge.
      const inset = async (outer: string, inner: string) => { const [o, i] = [await box(page, outer), await box(page, inner)]; return { x: i.x - o.x, y: i.y - o.y }; };
      const sameInset = async (pairs: [string, string, string, string][]) => {
        for (const [realOuter, realInner, skelOuter, skelInner] of pairs) {
          const [a, b] = [await inset(realOuter, realInner), await inset(skelOuter, skelInner)];
          assert.ok(Math.abs(a.x - b.x) <= 0.5 && Math.abs(a.y - b.y) <= 0.5, `${skelInner}: ${JSON.stringify(a)} vs ${JSON.stringify(b)}`);
        }
      };
      // A plain media row on the Agents sidebar's hooks (48 tall, 4 x 10 inside, a 34 pt tile): one title, one footnote.
      await same('real-media', 'skeleton-media', ['height', 'width'], 'media row');
      assert.equal((await box(page, 'skeleton-media')).height, 48);
      await sameInset([['real-media', 'real-media-tile', 'skeleton-media', 'skeleton-media-tile'],
        ['real-media', 'real-media-content', 'skeleton-media', 'skeleton-media-content']]);
      await same('real-media-tile', 'skeleton-media-tile', ['width', 'height'], 'tile');
      // The default media row with a two-line subtitle on a grouped island.
      await same('real-two-line', 'skeleton-two-line', ['height'], 'two-line row');
      await sameInset([['real-two-line', 'real-two-line-tile', 'skeleton-two-line', 'skeleton-two-line-tile']]);
      // Island rows, one line each: the row's height, the text's inset, and the second row under the first's separator.
      await same('real-inset', 'skeleton-inset', ['height'], 'inset row');
      await same('real-inset-2', 'skeleton-inset-2', ['height'], 'inset row 2');
      await sameInset([['real-inset', 'real-inset-content', 'skeleton-inset', 'skeleton-inset-content'],
        ['real-inset', 'real-inset-2', 'skeleton-inset', 'skeleton-inset-2']]);
      // A sidebar row: its glyph's column and its title where the real ones are.
      await same('real-sidebar', 'skeleton-sidebar', ['height'], 'sidebar row');
      await sameInset([['real-sidebar', 'real-sidebar-title', 'skeleton-sidebar', 'skeleton-sidebar-title']]);
      // The mark is centred where the glyph is, in the same column.
      const [glyph, mark] = [await box(page, 'real-sidebar-glyph'), await box(page, 'skeleton-sidebar-glyph')];
      const [row, skeletonRow] = [await box(page, 'real-sidebar'), await box(page, 'skeleton-sidebar')];
      assert.equal(glyph.width, mark.width);
      assert.ok(Math.abs(glyph.x - row.x - (mark.x - skeletonRow.x)) <= 0.5);
      assert.ok(Math.abs(glyph.y + glyph.height / 2 - row.y - (mark.y + mark.height / 2 - skeletonRow.y)) <= 0.5, JSON.stringify([glyph, mark]));
      // An inspector: the bar, the header and the section of value rows.
      await same('real-detail-bar', 'skeleton-detail-bar', ['height'], 'detail bar');
      await same('real-detail-header', 'skeleton-detail-header', ['height', 'width'], 'inspector header');
      await same('real-detail-section', 'skeleton-detail-section', ['height'], 'detail section');
      await sameInset([['real-detail', 'real-detail-stack', 'skeleton-detail', 'skeleton-detail-stack'],
        ['real-detail', 'real-detail-header', 'skeleton-detail', 'skeleton-detail-header'],
        ['real-detail', 'real-detail-section', 'skeleton-detail', 'skeleton-detail-section']]);
      // The bar is the line's length the app asks for, centred on the line, in rounded corners; a block takes its size.
      const title = await page.getByTestId('skeleton-title').evaluate((el) => {
        const bar = getComputedStyle(el, '::before'); const line = el.getBoundingClientRect();
        return { line: line.height, lineWidth: line.width, width: Number.parseFloat(bar.width), height: Number.parseFloat(bar.height), radius: bar.borderTopLeftRadius };
      });
      assert.equal(title.line, 20);
      assert.ok(Math.abs(title.width - title.lineWidth * 0.6) <= 0.5, JSON.stringify(title));
      assert.ok(Math.abs(title.height - 15 * 0.75) <= 0.01, JSON.stringify(title));
      assert.equal(title.radius, '4px');
      const block = await box(page, 'skeleton-block');
      assert.deepEqual([block.width, block.height], [120, 36]);
      // In a container as wide as its contents, the bar's length is the contents' width.
      assert.equal((await box(page, 'skeleton-fit')).width, 100 + 28);
      await page.close();
    });

    await t.test('a loading skeleton shines, and stands still under reduced motion', async () => {
      const read = async (page: Page, id: string, pseudo?: string) => {
        const s = await style(page, id, ['animation-name', 'background-image'], pseudo);
        return { name: s['animation-name'], image: s['background-image'] === 'none' ? 'none' : 'gradient' };
      };
      const paint = async (page: Page) => ({
        text: await read(page, 'skeleton-title', '::before'), glyph: await read(page, 'skeleton-sidebar-glyph', '::before'),
        tile: await read(page, 'skeleton-media-tile'), block: await read(page, 'skeleton-block'),
        region: (await style(page, 'skeleton-media-region', ['animation-name']))['animation-name'],
      });
      const page = await open('light');
      assert.deepEqual(await paint(page), {
        text: { name: 'ui-skeleton-shine', image: 'gradient' }, glyph: { name: 'ui-skeleton-shine', image: 'gradient' },
        tile: { name: 'ui-skeleton-shine', image: 'gradient' }, block: { name: 'ui-skeleton-shine', image: 'gradient' }, region: 'ui-skeleton-appear',
      });
      await page.emulateMedia({ reducedMotion: 'reduce' });
      assert.deepEqual(await paint(page), {
        text: { name: 'none', image: 'none' }, glyph: { name: 'none', image: 'none' },
        tile: { name: 'none', image: 'none' }, block: { name: 'none', image: 'none' }, region: 'none',
      });
      // Still drawn: the fill stays.
      assert.notEqual(await page.getByTestId('skeleton-media-tile').evaluate((el) => getComputedStyle(el).backgroundColor), 'rgba(0, 0, 0, 0)');
      await page.close();
    });

    await t.test('a loading skeleton is busy, says what is loading once, and hides its placeholders', async () => {
      const page = await open('light');
      const region = page.getByTestId('skeleton-media-region');
      assert.equal(await region.getAttribute('aria-busy'), 'true');
      // One status, read but not drawn; the rows are not in the accessibility tree.
      assert.equal(await region.ariaSnapshot(), '- status: Loading agents');
      assert.equal(await page.getByRole('status').filter({ hasText: 'Loading agents' }).count(), 1);
      const status = await box(page, 'skeleton-status');
      assert.ok(status.width <= 1 && status.height <= 1, JSON.stringify(status));
      assert.equal(await page.getByTestId('skeleton-media-list').getAttribute('aria-hidden'), 'true');
      assert.equal((await page.getByTestId('skeleton-media-list').textContent())!.trim(), '');
      // The detail's: the stack is busy, its status read, the header and section hidden.
      assert.equal(await page.getByTestId('skeleton-detail-stack').ariaSnapshot(), '- status: Loading the container');
      await page.close();
    });

    for (const [scheme, fill] of [['light', 'rgba(118, 118, 128, 0.16)'], ['dark', 'rgba(118, 118, 128, 0.32)']] as const) {
      await t.test(`${scheme}: a loading skeleton is drawn in the system fill`, async () => {
        const page = await open(scheme);
        for (const [id, pseudo] of [['skeleton-title', '::before'], ['skeleton-sidebar-glyph', '::before'], ['skeleton-media-tile'], ['skeleton-block']]) {
          assert.equal((await style(page, id, ['background-color'], pseudo))['background-color'], fill, id);
        }
        // The shine is white, stronger on the light fill than on the dark one.
        const shine = await page.getByTestId('skeleton-block').evaluate((el) => getComputedStyle(el).backgroundImage);
        assert.match(shine, scheme === 'light' ? /rgba\(255, 255, 255, 0\.55\)/ : /rgba\(255, 255, 255, 0\.08\)/);
        // A card's own fill is a hook.
        await page.getByTestId('skeleton-block').evaluate((el) => (el as HTMLElement).style.setProperty('--ui-skeleton-fill', 'rgb(1, 2, 3)'));
        assert.equal(await page.getByTestId('skeleton-block').evaluate((el) => getComputedStyle(el).backgroundColor), 'rgb(1, 2, 3)');
        await page.close();
      });
    }

    await t.test('pane widths keep the 1032 window\'s proportions as it widens, capped only past 1600', async () => {
      const page = await open('light');
      await inject(page, `
        <main class="ui-workspace" style="height: 300px" data-testid="prop-ws">
          <nav class="ui-workspace-primary ui-workspace-pane" data-testid="prop-primary"></nav>
          <section class="ui-workspace-list ui-workspace-pane" data-testid="prop-list"></section>
          <section class="ui-workspace-detail ui-workspace-pane"></section></main>
        <main class="ui-workspace" style="height: 300px; --ui-workspace-primary-width: calc(100vw * 222 / 1032); --ui-workspace-list-width: calc(100vw * 352 / 1032)" data-testid="card-ws">
          <nav class="ui-workspace-primary ui-workspace-pane" data-testid="card-primary"></nav>
          <section class="ui-workspace-list ui-workspace-pane" data-testid="card-list"></section>
          <section class="ui-workspace-detail ui-workspace-pane"></section></main>`);
      const widths = async (prefix: string) => [(await box(page, `${prefix}-primary`)).width, (await box(page, `${prefix}-list`)).width].map((w) => Math.round(w * 10) / 10);
      for (const [window, primary, list] of [[1032, 280, 300], [900, 244.2, 261.6], [1280, 347.3, 372.1], [1376, 373.3, 400], [1800, 434, 465]]) {
        await page.setViewportSize({ width: window, height: 900 });
        assert.deepEqual(await widths('prop'), [primary, list], `${window}`);
      }
      // A card's proportional hooks scale with no cap.
      await page.setViewportSize({ width: 1376, height: 900 });
      assert.deepEqual(await widths('card'), [296, 469.3]);
      await page.close();
    });
  });
}
