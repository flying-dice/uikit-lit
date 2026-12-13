import assert from 'node:assert/strict';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { chromium, webkit, type Page } from 'playwright-core';
import { createServer } from 'vite';

const root = fileURLToPath(new URL('..', import.meta.url));
const settle = (page: Page) => page.evaluate(() => new Promise<void>(resolve => {
  requestAnimationFrame(() => requestAnimationFrame(() => resolve()));
}));
const focused = (page: Page) => page.evaluate(() => (
  document.activeElement?.getAttribute('data-testid') ?? document.activeElement?.tagName
));
const resize = async (page: Page, width: number) => {
  await page.setViewportSize({ width, height: 800 });
  await page.waitForFunction(wide => document.querySelector('[data-testid="workspace"]')
    ?.getAttribute('data-wide') === String(wide), width >= 900);
  await settle(page);
};

for (const engine of [chromium, webkit]) {
  test(`${engine.name()} workspace breakpoint focus`, async t => {
    const server = await createServer({ root, logLevel: 'error', server: { host: '127.0.0.1', port: 0, hmr: false } });
    t.after(() => server.close());
    await server.listen();
    const browser = await engine.launch();
    t.after(() => browser.close());
    const page = await browser.newPage({ viewport: { width: 834, height: 800 } });
    const opener = page.getByTestId('opener');
    const back = page.getByTestId('back');
    const list = page.getByTestId('list');
    await page.goto(new URL('harness/web/workspace-focus.html', server.resolvedUrls?.local[0]).href);
    await page.getByTestId('workspace').waitFor();
    await resize(page, 834);

    await t.test('moves a hidden opener or Back to the visible, current Library heading', async () => {
      await opener.focus();
      await resize(page, 900);
      assert.equal(await focused(page), 'library-heading');
      assert.equal(await opener.isVisible(), false);

      await resize(page, 899);
      assert.equal(await focused(page), 'opener');
      await opener.press('Enter');
      assert.equal(await focused(page), 'back');
      assert.equal(await list.getAttribute('inert'), '');
      const previousHeading = await page.getByTestId('library-heading').elementHandle();
      await resize(page, 1032);
      assert.equal(await previousHeading?.evaluate(heading => heading.isConnected), false);
      assert.equal(await page.getByTestId('library-heading').isVisible(), true);
      assert.equal(await focused(page), 'library-heading');
      assert.equal(await opener.getAttribute('aria-expanded'), 'false');
      assert.equal(await list.getAttribute('inert'), null);
    });

    await t.test('keeps valid workspace focus and leaves navigation to the app', async () => {
      await resize(page, 402);
      await opener.press('Enter');
      await resize(page, 834);
      assert.equal(await focused(page), 'back');
      await back.press('Escape');
      assert.equal(await focused(page), 'opener');
      await opener.press('Enter');
      await page.getByTestId('library-item').focus();
      await resize(page, 1032);
      assert.equal(await focused(page), 'library-item');

      await page.getByTestId('refresh').focus();
      await resize(page, 834);
      await resize(page, 1032);
      assert.equal(await focused(page), 'refresh');
    });

    await t.test('preserves focus outside the workspace and respects purposeful blur', async () => {
      await resize(page, 834);
      await opener.press('Enter');
      await page.getByTestId('outside').focus();
      await resize(page, 1032);
      assert.equal(await focused(page), 'outside');
      assert.equal(await opener.getAttribute('aria-expanded'), 'false');

      await resize(page, 834);
      await opener.focus();
      await opener.blur();
      assert.equal(await focused(page), 'BODY');
      await resize(page, 1032);
      assert.equal(await focused(page), 'BODY');

      await resize(page, 834);
      await opener.focus();
      await page.getByTestId('outside-copy').click();
      await resize(page, 1032);
      assert.equal(await focused(page), 'BODY');
    });

    await t.test('cancels restoration on outside interaction during a breakpoint change', async () => {
      await resize(page, 834);
      await opener.focus();
      await page.evaluate(() => {
        matchMedia('(width >= 900px)').addEventListener('change', () => {
          document.querySelector('[data-testid="outside-copy"]')?.dispatchEvent(
            new PointerEvent('pointerdown', { bubbles: true, composed: true }),
          );
        }, { once: true });
      });
      await resize(page, 1032);
      assert.equal(await focused(page), 'BODY');
    });

    await t.test('moves focus on when the app removes the focused control as the layout changes', async () => {
      await resize(page, 834);
      await page.evaluate(() => {
        const control = document.createElement('button');
        control.type = 'button';
        control.dataset.testid = 'removed';
        control.dataset.removeOnChange = '';
        control.textContent = 'Only in the narrower layout';
        document.querySelector('[data-testid="list"]')!.append(control);
      });
      await page.getByTestId('removed').focus();
      await resize(page, 1032);
      assert.equal(await page.getByTestId('removed').count(), 0);
      assert.equal(await focused(page), 'library-heading');
    });

    await t.test('waits for a breakpoint whose change comes after the frame, and keeps focus until something takes it', async () => {
      // One resize across two breakpoints can dispatch the second change after the first one's frame (WebKit). The
      // breakpoints here are stand-ins whose changes the test dispatches, so the late change happens every run.
      for (let run = 0; run < 20; run += 1) {
        // A string, so the bundler adds no helpers the page lacks.
        const result = await page.evaluate(`(async () => {
          const { observeWorkspaceBreakpointFocus } = await import('/dist/foundation/workspace-breakpoint-focus.js');
          const frames = async count => { for (let i = 0; i < count; i += 1) await new Promise(r => requestAnimationFrame(r)); };
          const host = document.createElement('div');
          host.innerHTML = '<button type="button">Only wide</button><button type="button" hidden>Only compact</button>';
          document.body.append(host);
          const [wideOnly, compactOnly] = host.querySelectorAll('button');
          const wide = Object.assign(new EventTarget(), { matches: true });
          const compact = Object.assign(new EventTarget(), { matches: false });
          let asked = 0;
          const stop = observeWorkspaceBreakpointFocus(host, {
            breakpoints: [wide, compact],
            onChange: changed => { if (changed === compact) compactOnly.hidden = !compact.matches; },
            fallback: () => { asked += 1; return compactOnly.hidden ? null : compactOnly; },
          });
          const name = () => document.activeElement === compactOnly ? 'compact-only' : document.activeElement?.tagName;
          wideOnly.focus();
          // Both breakpoints have changed; only the first one's change has been dispatched.
          wide.matches = false;
          compact.matches = true;
          wideOnly.hidden = true;
          wide.dispatchEvent(new Event('change'));
          await frames(4);
          const beforeSecond = name() + ' asked ' + asked;
          compact.dispatchEvent(new Event('change'));
          await frames(2);
          const afterSecond = name();
          stop();
          host.remove();
          return [beforeSecond, afterSecond];
        })()`) as [string, string];
        // Nothing is focused, and the fallback is not asked, until the whole layout has been applied.
        assert.match(result[0], / asked 0$/, `run ${run}`);
        assert.doesNotMatch(result[0], /^compact-only/, `run ${run}`);
        assert.equal(result[1], 'compact-only', `run ${run}`);
      }
    });

    await t.test('retries a removed control\'s fallback on a later change when none was ready', async () => {
      const result = await page.evaluate(`(async () => {
        const { observeWorkspaceBreakpointFocus } = await import('/dist/foundation/workspace-breakpoint-focus.js');
        const frames = async count => { for (let i = 0; i < count; i += 1) await new Promise(r => requestAnimationFrame(r)); };
        const host = document.createElement('div');
        host.innerHTML = '<button type="button">Removed</button><button type="button" hidden>Shown later</button>';
        document.body.append(host);
        const [removed, later] = host.querySelectorAll('button');
        const first = Object.assign(new EventTarget(), { matches: false });
        const second = Object.assign(new EventTarget(), { matches: false });
        const stop = observeWorkspaceBreakpointFocus(host, {
          breakpoints: [first, second],
          onChange: changed => { if (changed === first) removed.remove(); else later.hidden = false; },
          fallback: () => later.hidden ? null : later,
        });
        removed.focus();
        first.matches = true;
        first.dispatchEvent(new Event('change'));
        await frames(14);
        second.matches = true;
        second.dispatchEvent(new Event('change'));
        await frames(2);
        const focused = document.activeElement === later;
        stop();
        host.remove();
        return focused;
      })()`);
      assert.equal(result, true);
    });

    await t.test('keeps focus that an app moves and refocuses during a change', async () => {
      const result = await page.evaluate(`(async () => {
        const { observeWorkspaceBreakpointFocus } = await import('/dist/foundation/workspace-breakpoint-focus.js');
        const frames = async count => { for (let i = 0; i < count; i += 1) await new Promise(r => requestAnimationFrame(r)); };
        const host = document.createElement('div');
        host.innerHTML = '<div></div><div></div><button type="button">Fallback</button>';
        document.body.append(host);
        const [from, to, fallback] = host.children;
        const moved = document.createElement('button');
        moved.textContent = 'Moved';
        from.append(moved);
        const first = Object.assign(new EventTarget(), { matches: false });
        const second = Object.assign(new EventTarget(), { matches: false });
        const stop = observeWorkspaceBreakpointFocus(host, {
          breakpoints: [first, second],
          onChange: changed => {
            if (changed === first) { to.append(moved); moved.focus(); } else moved.hidden = true;
          },
          fallback: () => fallback,
        });
        moved.focus();
        first.matches = true;
        first.dispatchEvent(new Event('change'));
        await frames(2);
        second.matches = true;
        second.dispatchEvent(new Event('change'));
        await frames(2);
        const focused = document.activeElement === fallback;
        stop();
        host.remove();
        return focused;
      })()`);
      assert.equal(result, true);
    });

    await t.test('handles a jump across both breakpoints and stops on cleanup', async () => {
      await resize(page, 402);
      await opener.press('Enter');
      await resize(page, 1032);
      assert.equal(await focused(page), 'library-heading');
      await resize(page, 402);
      assert.equal(await focused(page), 'opener');
      await opener.press('Enter');
      await page.evaluate(() => {
        matchMedia('(width >= 900px)').addEventListener('change', () => {
          (window as Window & { stopObserving: () => void }).stopObserving();
        }, { once: true });
      });
      await resize(page, 1032);
      assert.equal(await focused(page), 'BODY');
    });
  });
}
