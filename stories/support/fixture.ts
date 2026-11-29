/**
 * Stories for the UIKit probe fixtures (harness/fixtures.json): each renders exactly what the fidelity harness renders
 * and compares against real UIKit, in the toolbar's appearance and idiom (where the fixture has that idiom).
 */
import type { StoryObj } from '@storybook/web-components-vite';
import { devices } from 'uikit-lit';
import fixtures from '../../harness/fixtures.json';
import { renderFixture } from '../../harness/web/render';
import { deviceFor, fitZoom, type DeviceGlobals } from './device';

type Fixture = (typeof fixtures.fixtures)[number] & { idioms?: string[] };

export function fixtureStory(id: string): StoryObj {
  const f = (fixtures.fixtures as Fixture[]).find((x) => x.id === id);
  if (!f) throw new Error(`No fixture ${id}`);
  return {
    name: id,
    parameters: { deviceFrame: false, docs: { description: { story: `Probe fixture \`${id}\` (${f.kind}). Measured against UIKit on iOS 18 in CI.` } } },
    render: (_args, ctx) => {
      const g = ctx.globals as DeviceGlobals;
      const wanted = devices[deviceFor(g.device)]?.idiom === 'pad' ? 'pad' : 'phone';
      const idiom = (f.idioms && !f.idioms.includes(wanted) ? f.idioms[0] : wanted) as 'pad' | 'phone';
      const host = document.createElement('div');
      host.style.display = 'inline-block';
      const device = idiom === 'pad' ? 'iPad Pro 13-inch (M4)' : 'iPhone 16 Pro';
      host.style.zoom = String(g.zoom === 'fit' ? fitZoom(device) : Number(g.zoom) || 1);
      void renderFixture(f as never, idiom, g.appearance, { host, chrome: true });
      return host;
    },
  };
}
