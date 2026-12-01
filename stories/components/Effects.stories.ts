import type { Meta, StoryObj } from '@storybook/web-components-vite';
import { html } from 'lit';
import {
  UIBlurEffect, UIViewPropertyAnimator, UICubicTimingParameters, UISpringTimingParameters,
  UIDynamicAnimator, UIDynamicElement, UIGravityBehavior, UICollisionBehavior, UIDynamicItemBehavior,
  UIDragInteraction, UIDropInteraction, UIDropProposal, UIContextMenuInteraction, UIContextMenuConfiguration,
  UIEditMenuInteraction, UIEditMenuConfiguration, menu, action, blurEffectStyles,
} from 'uikit-lit';
import type { UIBlurEffectStyle, UIEditMenuConfiguration as EditConfig, UIView } from 'uikit-lit';
import { screen } from '../support/device';

/** Effects and interactions: blur, property animation, dynamics, drag and drop, context and edit menus, tint dimming. */
const meta: Meta = { title: 'Components/Effects', tags: ['autodocs'] };
export default meta;

const doc = (story: string) => ({ docs: { description: { story } } });
const box = (css: string, text = '') => { const d = document.createElement('div'); d.style.cssText = css; d.textContent = text; return d; };
const stack = (...els: HTMLElement[]) => { const d = document.createElement('div'); d.style.cssText = 'display:grid;gap:12px'; d.append(...els); return d; };
const button = (title: string, onClick: () => void) => {
  const b = document.createElement('ui-button');
  b.setAttribute('configuration', 'tinted'); b.title = title; b.addEventListener('click', onClick); return b;
};
const note = (text: string) => html`<ui-label font="footnote" text-color="secondaryLabel" number-of-lines="0" text=${text}></ui-label>`;

// ── UIBlurEffect ─────────────────────────────────────────────────────────────
export const BlurEffect: StoryObj<{ style: UIBlurEffectStyle }> = {
  name: 'UIBlurEffect (UIVisualEffectView styles)',
  args: { style: 'systemMaterial' },
  argTypes: { style: { control: 'select', options: [...blurEffectStyles], description: 'UIBlurEffect.Style' } },
  parameters: doc(`A blur effect applied through a UIVisualEffectView: the material's blur and tint over what is behind the view. Usage:

\`\`\`ts
import { UIBlurEffect } from 'uikit-lit';

const effect = new UIBlurEffect('systemThinMaterial');                       // UIBlurEffect(style:)
const view = document.createElement('ui-visual-effect-view');
view.effect = effect.style;
const { blur, tint } = effect.layers(false);                                 // the backdrop-filter and the tint, separately
\`\`\`
The \`...Light\` and \`...Dark\` styles keep their appearance; the system materials follow the trait collection.`),
  render: (a) => {
    const bg = box('height:200px;border-radius:16px;position:relative;overflow:hidden;background:linear-gradient(135deg,#ff375f,#ff9f0a 35%,#30d158 65%,#0a84ff)');
    bg.append(box('position:absolute;left:24px;top:20px;width:90px;height:90px;border-radius:50%;background:#fff'), box('position:absolute;right:30px;bottom:20px;width:130px;height:60px;background:#000'));
    const fx = document.createElement('ui-visual-effect-view') as HTMLElement & { effect: UIBlurEffectStyle };
    fx.effect = new UIBlurEffect(a.style).style;
    fx.style.cssText = 'position:absolute;left:12px;right:12px;bottom:12px;height:90px;border-radius:12px;overflow:hidden';
    const label = document.createElement('ui-label') as HTMLElement & { text: string };
    label.text = a.style; label.style.cssText = 'display:block;padding:12px';
    fx.append(label); bg.append(fx);
    return screen('UIBlurEffect', bg);
  },
};

// ── UIViewPropertyAnimator ───────────────────────────────────────────────────
export const ViewPropertyAnimator: StoryObj<{ duration: number; timing: string }> = {
  name: 'UIViewPropertyAnimator',
  args: { duration: 1.2, timing: 'easeInOut' },
  argTypes: { duration: { control: { type: 'range', min: 0.2, max: 3, step: 0.1 } }, timing: { control: 'inline-radio', options: ['linear', 'easeInOut', 'spring'] } },
  parameters: doc(`An interruptible, scrubbable animation. Start, pause, reverse and scrub it. Usage:

\`\`\`ts
const animator = new UIViewPropertyAnimator(0.4, new UISpringTimingParameters({ dampingRatio: 0.6 }));
animator.addAnimations((progress) => { box.style.transform = \`translateX(\${progress * 200}px)\`; });
animator.addCompletion((position) => console.log(position));    // 'end' | 'start' | 'current'
animator.startAnimation();
animator.pauseAnimation();                                       // interrupt
animator.fractionComplete = 0.5;                                 // scrub
animator.isReversed = true; animator.continueAnimation();        // run back
\`\`\``),
  render: (a) => {
    const track = box('position:relative;height:56px;border-radius:12px;background:var(--ui-color-secondary-system-fill)');
    const knob = box('position:absolute;left:4px;top:4px;width:48px;height:48px;border-radius:10px;background:var(--ui-tint)');
    track.append(knob);
    const state = document.createElement('ui-label') as HTMLElement & { text: string };
    const travel = () => track.clientWidth - 56;
    let animator: UIViewPropertyAnimator;
    const make = () => {
      animator = new UIViewPropertyAnimator(a.duration, a.timing === 'spring' ? new UISpringTimingParameters({ dampingRatio: 0.55 }) : new UICubicTimingParameters(a.timing as 'linear' | 'easeInOut'));
      animator.addAnimations((p) => { knob.style.transform = `translateX(${p * travel()}px)`; });
      animator.addCompletion((pos) => { state.text = `completed at .${pos}`; });
      state.text = 'inactive';
    };
    make();
    const slider = document.createElement('ui-slider') as HTMLElement & { value: number };
    slider.addEventListener('input', () => { animator.pauseAnimation(); animator.fractionComplete = slider.value; state.text = `scrubbed to ${slider.value.toFixed(2)}`; });
    return screen('UIViewPropertyAnimator', stack(track, state,
      button('Start', () => { if (animator.state === 'inactive') { knob.style.transform = ''; make(); } animator.isReversed = false; animator.startAnimation(); state.text = 'running'; }),
      button('Pause', () => { animator.pauseAnimation(); state.text = `paused at ${animator.fractionComplete.toFixed(2)}`; }),
      button('Reverse', () => { animator.pauseAnimation(); animator.isReversed = !animator.isReversed; animator.continueAnimation(); state.text = animator.isReversed ? 'running back' : 'running'; }),
      slider));
  },
};

// ── UIDynamicAnimator ────────────────────────────────────────────────────────
export const DynamicAnimator: StoryObj<{ elasticity: number; gravity: number }> = {
  name: 'UIDynamicAnimator',
  args: { elasticity: 0.6, gravity: 1 },
  argTypes: { elasticity: { control: { type: 'range', min: 0, max: 1, step: 0.05 } }, gravity: { control: { type: 'range', min: 0, max: 3, step: 0.1 } } },
  parameters: doc(`Physics for views: gravity, collisions, springs. Tap "Drop" to release the squares inside the reference bounds. Usage:

\`\`\`ts
const animator = new UIDynamicAnimator({ width: 320, height: 300 });          // reference bounds
const item = new UIDynamicElement({ x: 40, y: 0, width: 40, height: 40 }, (it) => {
  el.style.transform = \`translate(\${it.center.x - 20}px, \${it.center.y - 20}px)\`;
});
const gravity = new UIGravityBehavior([item]);
const collision = new UICollisionBehavior([item]); collision.translatesReferenceBoundsIntoBoundary = true;
const bounce = new UIDynamicItemBehavior([item]); bounce.elasticity = 0.6;
[gravity, collision, bounce].forEach((b) => animator.addBehavior(b));
\`\`\``),
  render: (a) => {
    const arena = box('position:relative;height:300px;border-radius:16px;overflow:hidden;background:var(--ui-color-secondary-system-fill)');
    const drop = () => {
      arena.replaceChildren();
      const w = arena.clientWidth, h = arena.clientHeight;
      const animator = new UIDynamicAnimator({ width: w, height: h });
      const items = [0, 1, 2, 3].map((i) => {
        const el = box(`position:absolute;left:0;top:0;width:40px;height:40px;border-radius:8px;background:hsl(${i * 80 + 200} 80% 55%)`);
        arena.append(el);
        return new UIDynamicElement({ x: 30 + i * 60, y: 10 + i * 20, width: 40, height: 40 }, (it) => { el.style.transform = `translate(${it.center.x - 20}px, ${it.center.y - 20}px) rotate(${it.transform.rotation}rad)`; });
      });
      const gravity = new UIGravityBehavior(items); gravity.magnitude = a.gravity;
      const collision = new UICollisionBehavior(items); collision.translatesReferenceBoundsIntoBoundary = true;
      const props = new UIDynamicItemBehavior(items); props.elasticity = a.elasticity; props.allowsRotation = false;
      for (const b of [gravity, collision, props]) animator.addBehavior(b);
    };
    return screen('UIDynamicAnimator', stack(arena, button('Drop', drop)));
  },
};

// ── UIDragInteraction / UIDropInteraction ────────────────────────────────────
const dragDropDemo = (log: (s: string) => void) => {
  const tile = (text: string, bg: string) => box(`padding:16px;border-radius:12px;background:${bg};color:#fff;font:600 15px system-ui;text-align:center;touch-action:none`, text);
  const source = tile('Drag me', '#0a84ff');
  const target = box('padding:28px 16px;border-radius:12px;border:2px dashed var(--ui-color-separator);text-align:center;font:15px system-ui', 'Drop here');
  const drag = new UIDragInteraction({
    itemsForBeginning: () => [{ itemProvider: { object: 'Issue 42' }, localObject: 'Issue 42' } as never],
    sessionWillBegin: () => log('drag began'),
    sessionDidEnd: (_i, _s, op) => log(`drag ended: ${op}`),
  });
  const drop = new UIDropInteraction({
    sessionDidEnter: () => { target.style.borderColor = 'var(--ui-tint)'; },
    sessionDidUpdate: () => new UIDropProposal('copy'),
    sessionDidExit: () => { target.style.borderColor = ''; },
    performDrop: (_i, s) => { target.textContent = `Dropped ${s.items.map((i) => i.localObject).join(', ')}`; target.style.borderColor = ''; log('performDrop'); },
  });
  drag.didMove(source); drop.didMove(target);   // or view.addInteraction(drag) on a UIView
  return { source, target };
};

export const DragInteraction: StoryObj = {
  name: 'UIDragInteraction',
  parameters: doc(`Makes a view a drag source. A mouse drags after 4 pt; touch needs a 350 ms long press. Usage:

\`\`\`ts
import { UIDragInteraction } from 'uikit-lit';

view.addInteraction(new UIDragInteraction({
  itemsForBeginning: (interaction, session) => [new UIDragItem(new NSItemProvider('Issue 42'))],   // [] cancels the drag
  sessionWillBegin: (interaction, session) => {},
  sessionDidEnd: (interaction, session, operation) => console.log(operation),
}));
\`\`\``),
  render: () => { const log = document.createElement('ui-label') as HTMLElement & { text: string }; const { source, target } = dragDropDemo((s) => { log.text = s; }); return screen('UIDragInteraction', stack(source, target, log)); },
};

export const DropInteraction: StoryObj = {
  name: 'UIDropInteraction',
  parameters: doc(`Makes a view a drop target for drag sessions. Usage:

\`\`\`ts
import { UIDropInteraction, UIDropProposal } from 'uikit-lit';

view.addInteraction(new UIDropInteraction({
  canHandle: (interaction, session) => true,
  sessionDidUpdate: () => new UIDropProposal('copy'),            // 'cancel' | 'forbidden' | 'copy' | 'move'
  performDrop: (interaction, session) => save(session.items),
}));
\`\`\``),
  render: () => { const log = document.createElement('ui-label') as HTMLElement & { text: string }; const { source, target } = dragDropDemo((s) => { log.text = s; }); return screen('UIDropInteraction', stack(source, target, log)); },
};

// ── UIContextMenuInteraction ─────────────────────────────────────────────────
export const ContextMenuInteraction: StoryObj = {
  name: 'UIContextMenuInteraction',
  parameters: doc(`Attaches a context menu to any view: right-click, or long-press on touch. Usage:

\`\`\`ts
import { UIContextMenuInteraction, UIContextMenuConfiguration, menu, action } from 'uikit-lit';

view.addInteraction(new UIContextMenuInteraction({
  configurationForMenuAtLocation: (interaction, location) => new UIContextMenuConfiguration({
    actionProvider: () => menu({ children: [action({ title: 'Copy', image: 'doc.on.doc', handler: copy })] }),
  }),
}));
\`\`\``),
  render: () => {
    const view = box('padding:32px 16px;border-radius:16px;background:var(--ui-color-secondary-system-grouped-background);text-align:center;font:17px system-ui', 'Right-click or long-press me');
    new UIContextMenuInteraction({
      configurationForMenuAtLocation: () => new UIContextMenuConfiguration({
        actionProvider: () => menu({ children: [action({ title: 'Copy', image: 'doc.on.doc' }), action({ title: 'Share', image: 'square.and.arrow.up' }), action({ title: 'Delete', image: 'trash', attributes: ['destructive'] })] }),
      }),
    }).didMove(view);
    return screen('UIContextMenuInteraction', view);
  },
};

// ── UIEditMenuInteraction ────────────────────────────────────────────────────
export const EditMenuInteraction: StoryObj<{ presentation: EditConfig['preferredPresentation'] }> = {
  name: 'UIEditMenuInteraction',
  args: { presentation: 'automatic' },
  argTypes: { presentation: { control: 'inline-radio', options: ['automatic', 'bar', 'menu'], description: 'automatic: touch and pen show the horizontal bar above the point, a mouse the vertical menu' } },
  parameters: doc(`The edit menu: a horizontal bar above the point after a touch long press, a vertical menu at the pointer for a secondary click. Usage:

\`\`\`ts
import { UIEditMenuInteraction, UIEditMenuConfiguration, menu, action } from 'uikit-lit';

const interaction = new UIEditMenuInteraction({
  menuFor: (interaction, configuration, suggestedActions) => menu({ children: [action({ title: 'Insert Issue Link', handler: insert })] }),
});
view.addInteraction(interaction);
interaction.presentEditMenu(UIEditMenuConfiguration.configuration(null, { x: 120, y: 40 }));
\`\`\`
The horizontal bar's geometry (40 pt bar, 16 pt item padding, 7.7 pt arrow, chevron paging) and colours are measured from UIKit's own bar (probe fixtures \`edit-menu-bar\`, \`edit-menu-bar-paged\`).`),
  render: (a) => {
    const view = box('position:relative;padding:36px 16px;border-radius:16px;background:var(--ui-color-secondary-system-grouped-background);text-align:center;font:17px system-ui', 'Tap, long-press or right-click');
    const interaction = new UIEditMenuInteraction({
      menuFor: () => menu({ children: [action({ title: 'Cut' }), action({ title: 'Copy' }), action({ title: 'Paste' }), action({ title: 'Insert Issue Link' })] }),
    });
    (view as unknown as UIView).addInteraction?.(interaction);
    interaction.didMove(view);
    const show = (e: MouseEvent) => {
      const r = view.getBoundingClientRect(); const c = UIEditMenuConfiguration.configuration(null, { x: e.clientX - r.left, y: e.clientY - r.top });
      c.preferredPresentation = a.presentation; interaction.presentEditMenu(c); e.preventDefault();
    };
    view.addEventListener('contextmenu', show);
    view.addEventListener('click', show);
    return screen('UIEditMenuInteraction', view);
  },
};

// ── UIView.tintAdjustmentMode ────────────────────────────────────────────────
export const TintAdjustmentMode: StoryObj<{ mode: 'automatic' | 'normal' | 'dimmed' }> = {
  name: 'UIView.tintAdjustmentMode (dimmed tint)',
  args: { mode: 'dimmed' },
  argTypes: { mode: { control: 'inline-radio', options: ['automatic', 'normal', 'dimmed'] } },
  parameters: doc(`\`dimmed\` turns the tint of a view and its subviews grey (rgb 147 in light, 106 in dark), as UIKit does behind a presented sheet or alert; sheets, alerts and menus set it on what they cover. Usage:

\`\`\`ts
container.tintAdjustmentMode = 'dimmed';      // the tint of everything inside turns grey
container.tintAdjustmentMode = 'automatic';   // back to inheriting
\`\`\``),
  render: (a) => html`${screen('tintAdjustmentMode', html`
    <ui-view tint-color="systemOrange" tint-adjustment-mode=${a.mode}>
      <ui-stack-view axis="vertical" spacing="12">
        <ui-button configuration="filled" title="Filled button"></ui-button>
        <ui-button configuration="plain" title="Plain button"></ui-button>
        <ui-switch is-on></ui-switch>
      </ui-stack-view>
    </ui-view>
    ${note('The three controls take the view\'s tint; with dimmed they draw in neutral grey.')}`)}`,
};

// ── Home indicator ───────────────────────────────────────────────────────────
export const HomeIndicator: StoryObj<{ showsHomeIndicator: boolean }> = {
  name: 'Home indicator',
  args: { showsHomeIndicator: true },
  argTypes: { showsHomeIndicator: { control: 'boolean', description: 'UIViewController.prefersHomeIndicatorAutoHidden, inverted: the window draws the indicator' } },
  parameters: doc(`The indicator pill at the bottom of an iPhone screen is drawn by \`<ui-window>\` (144 pt wide on iPhone 16 Pro, 5 pt high). Turn it off with \`shows-home-indicator="false"\`. Usage:

\`\`\`html
<ui-window device="iPhone 16 Pro" shows-home-indicator="false"> ... </ui-window>
\`\`\`
The indicator's colour adapts to what is behind it in UIKit; the kit draws a fixed translucent pill.`),
  render: (a) => { queueMicrotask(() => { const w = document.querySelector('ui-window') as (HTMLElement & { showsHomeIndicator: boolean }) | null; if (w) w.showsHomeIndicator = a.showsHomeIndicator; }); return screen('Home indicator', note('Look at the bottom edge of the screen.')); },
};
