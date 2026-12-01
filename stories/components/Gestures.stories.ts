import type { Meta, StoryObj } from '@storybook/web-components-vite';
import { html } from 'lit';
import { ref } from 'lit/directives/ref.js';
import {
  addGestureRecognizer, UIGestureRecognizer, UITapGestureRecognizer, UIPanGestureRecognizer, UILongPressGestureRecognizer,
  UIPinchGestureRecognizer, UIRotationGestureRecognizer, UISwipeGestureRecognizer, UIScreenEdgePanGestureRecognizer,
  UIHoverGestureRecognizer, UIImpactFeedbackGenerator, UISelectionFeedbackGenerator, UINotificationFeedbackGenerator,
  UIToolTipInteraction, type UIImpactFeedbackStyle, type UIHapticEventDetail,
} from 'uikit-lit';
import { screen } from '../support/device';

/** Gesture recognizers, haptic feedback generators and tooltips over Pointer Events. */
const meta: Meta = { title: 'Gestures', tags: ['autodocs'] };
export default meta;

const doc = (story: string) => ({ docs: { description: { story } } });
const out = (text = '') => html`<ui-label font="footnote" text-color="secondaryLabel" number-of-lines="0" text=${text}></ui-label>`;
const pad = 'position:relative;height:200px;border-radius:12px;background:rgba(120,120,128,.16);touch-action:none;user-select:none;display:flex;align-items:center;justify-content:center;overflow:hidden;font:15px -apple-system,system-ui,sans-serif;';

/** A pad that logs each gesture's state transitions to a ui-label. */
function gesturePad(title: string, make: (el: HTMLElement) => UIGestureRecognizer[], describe: (g: UIGestureRecognizer) => string = (g) => g.state) {
  let label: any;
  return html`<div style=${pad} ${ref((el) => {
    if (!el) return;
    const host = el as HTMLElement;
    for (const g of make(host)) {
      g.addTarget((r: UIGestureRecognizer) => { if (label) label.text = `${r.constructor.name.replace('Recognizer', '')}: ${describe(r)}`; });
      addGestureRecognizer(host, g);
    }
  })}>${title}</div><ui-label ${ref((el) => (label = el))} font="footnote" text-color="secondaryLabel" number-of-lines="0" text="Try it"></ui-label>`;
}

export const GestureRecognizerBase: StoryObj = {
  name: 'UIGestureRecognizer (states, delegate, require(toFail:))',
  parameters: doc(`Every recognizer is a state machine: \`possible → began → changed → ended | cancelled\`, or \`possible → failed\`. Discrete gestures go straight to \`ended\` (UIKit's \`recognized\`). \`require(toFail:)\` makes a single tap wait for a double tap to fail; the delegate can veto \`gestureRecognizerShouldBegin\`, filter touches and allow simultaneous recognition. \`cancelsTouchesInView\` suppresses the click that follows a recognised gesture. Usage:

\`\`\`ts
const single = new UITapGestureRecognizer(g => open());
const double = new UITapGestureRecognizer(g => zoom());
double.numberOfTapsRequired = 2;
single.require(double);                 // toFail
single.delegate = { gestureRecognizerShouldBegin: () => canOpen };
addGestureRecognizer(view, single);     // UIView.addGestureRecognizer
addGestureRecognizer(view, double);
\`\`\``),
  render: () => screen('Gesture recognizers', gesturePad('Tap once, or twice', () => {
    const single = new UITapGestureRecognizer(); const double = new UITapGestureRecognizer(); double.numberOfTapsRequired = 2;
    single.require(double);
    return [single, double];
  }, (g) => `${g.state} (${(g as UITapGestureRecognizer).numberOfTapsRequired} tap)`)),
};

export const Tap: StoryObj = {
  name: 'UITapGestureRecognizer',
  parameters: doc(`Recognises on lift when the finger moved at most 10 pt; \`numberOfTapsRequired\` and \`numberOfTouchesRequired\` as UIKit. Usage:

\`\`\`ts
const tap = new UITapGestureRecognizer(g => console.log(g.location()));
tap.numberOfTapsRequired = 2;
addGestureRecognizer(view, tap);
\`\`\``),
  render: () => screen('Tap', gesturePad('Tap here', () => [new UITapGestureRecognizer()], (g) => `${g.state} at ${Math.round(g.location().x)}, ${Math.round(g.location().y)}`)),
};

export const Pan: StoryObj = {
  name: 'UIPanGestureRecognizer',
  parameters: doc(`Begins after ~10 pt of travel; \`translation()\`, \`setTranslation\` and \`velocity()\` (pt/s) as UIKit. Usage:

\`\`\`ts
const pan = new UIPanGestureRecognizer(g => {
  const t = g.translation(), v = g.velocity();
  card.style.transform = \`translate(\${t.x}px, \${t.y}px)\`;
  if (g.state === 'ended') settle(v);
});
addGestureRecognizer(card, pan);
\`\`\``),
  render: () => screen('Pan', gesturePad('Drag', () => [new UIPanGestureRecognizer()], (g) => { const p = g as UIPanGestureRecognizer; const t = p.translation(); const v = p.velocity(); return `${g.state} t=(${Math.round(t.x)}, ${Math.round(t.y)}) v=(${Math.round(v.x)}, ${Math.round(v.y)}) pt/s`; })),
};

export const LongPress: StoryObj = {
  name: 'UILongPressGestureRecognizer',
  parameters: doc(`Begins after \`minimumPressDuration\` (0.5 s) if the touch moved less than \`allowableMovement\` (10 pt); then reports changes until lift. Usage:

\`\`\`ts
const lp = new UILongPressGestureRecognizer(g => { if (g.state === 'began') showMenu(g.location()); });
lp.minimumPressDuration = 0.5;
addGestureRecognizer(view, lp);
\`\`\``),
  render: () => screen('Long press', gesturePad('Press and hold', () => [new UILongPressGestureRecognizer()])),
};

export const PinchAndRotation: StoryObj = {
  name: 'UIPinchGestureRecognizer and UIRotationGestureRecognizer',
  parameters: doc(`Two pointers give \`scale\` / \`velocity\` (pinch) and \`rotation\` (radians) / \`velocity\` (rotation). Needs a touch screen (or two pointers); the delegate allows both at once. Usage:

\`\`\`ts
const pinch = new UIPinchGestureRecognizer(g => img.style.scale = String(g.scale));
const rot = new UIRotationGestureRecognizer(g => img.style.rotate = g.rotation + 'rad');
pinch.delegate = { gestureRecognizer_shouldRecognizeSimultaneouslyWith: () => true };
addGestureRecognizer(view, pinch); addGestureRecognizer(view, rot);
\`\`\``),
  render: () => screen('Pinch and rotation', gesturePad('Two-finger pinch / twist', () => {
    const pinch = new UIPinchGestureRecognizer(), rot = new UIRotationGestureRecognizer();
    pinch.delegate = { gestureRecognizer_shouldRecognizeSimultaneouslyWith: () => true };
    return [pinch, rot];
  }, (g) => g instanceof UIPinchGestureRecognizer ? `${g.state} scale ${g.scale.toFixed(2)}` : `${g.state} ${((g as UIRotationGestureRecognizer).rotation * 180 / Math.PI).toFixed(0)}°`)),
};

export const Swipe: StoryObj = {
  name: 'UISwipeGestureRecognizer',
  parameters: doc(`Discrete: recognises a quick drag of at least 50 pt in its \`direction\`. One recogniser per direction, as in UIKit. Usage:

\`\`\`ts
const left = new UISwipeGestureRecognizer(() => next());
left.direction = ['left'];
addGestureRecognizer(view, left);
\`\`\``),
  render: () => screen('Swipe', gesturePad('Swipe any direction', () => (['left', 'right', 'up', 'down'] as const).map((d) => { const s = new UISwipeGestureRecognizer(); s.direction = [d]; return s; }), (g) => `swiped ${(g as UISwipeGestureRecognizer).recognizedDirection}`)),
};

export const ScreenEdgePan: StoryObj = {
  name: 'UIScreenEdgePanGestureRecognizer',
  parameters: doc(`A pan that must start within 20 pt of an edge and travel away from it. Usage:

\`\`\`ts
const edge = new UIScreenEdgePanGestureRecognizer(g => drawer.progress = g.translation().x / 300);
edge.edges = ['left'];
addGestureRecognizer(window, edge);
\`\`\``),
  render: () => screen('Screen edge pan', gesturePad('Drag from the left edge', () => { const e = new UIScreenEdgePanGestureRecognizer(); e.edges = ['left']; return [e]; }, (g) => `${g.state} x=${Math.round((g as UIPanGestureRecognizer).translation().x)}`)),
};

export const Hover: StoryObj = {
  name: 'UIHoverGestureRecognizer',
  parameters: doc(`Reports a mouse or pen pointer entering (\`began\`), moving (\`changed\`) and leaving (\`ended\`) the view. Usage:

\`\`\`ts
addGestureRecognizer(row, new UIHoverGestureRecognizer(g => row.classList.toggle('hover', g.state !== 'ended')));
\`\`\``),
  render: () => screen('Hover', gesturePad('Move the pointer over me', () => [new UIHoverGestureRecognizer()], (g) => `${g.state} at ${Math.round(g.location().x)}, ${Math.round(g.location().y)}`)),
};

function hapticPad(label: string, buttons: { title: string; fire: () => void }[]) {
  let log: any;
  const onHaptic = (e: Event) => { const d = (e as CustomEvent<UIHapticEventDetail>).detail; if (log) log.text = `uikit-haptic: ${d.generator}${d.style ? ' ' + d.style : ''}${d.type ? ' ' + d.type : ''} [${d.pattern.join(', ')}] ms`; };
  return screen(label, html`${buttons.map((b) => html`<ui-button title=${b.title} @click=${b.fire}></ui-button>`)}
    <ui-label ${ref((el) => { log = el; if (el) window.addEventListener('uikit-haptic', onHaptic); })} font="footnote" text-color="secondaryLabel" number-of-lines="0" text="Fires navigator.vibrate where supported and a uikit-haptic window event."></ui-label>`);
}

export const ImpactFeedback: StoryObj = {
  name: 'UIImpactFeedbackGenerator',
  parameters: doc(`Calls \`navigator.vibrate\` where the Vibration API exists and dispatches a \`uikit-haptic\` event on \`window\` (the simulator shows an indicator from it). Usage:

\`\`\`ts
const impact = new UIImpactFeedbackGenerator('medium');
impact.prepare();
impact.impactOccurred(0.8);   // intensity 0…1
window.addEventListener('uikit-haptic', e => flash(e.detail));
\`\`\``),
  render: () => hapticPad('Impact', (['light', 'medium', 'heavy', 'soft', 'rigid'] as UIImpactFeedbackStyle[]).map((s) => ({ title: s, fire: () => new UIImpactFeedbackGenerator(s).impactOccurred() }))),
};

export const SelectionFeedback: StoryObj = {
  name: 'UISelectionFeedbackGenerator',
  parameters: doc(`A light tick for selection changes. Usage:

\`\`\`ts
const tick = new UISelectionFeedbackGenerator();
tick.selectionChanged();
\`\`\``),
  render: () => hapticPad('Selection', [{ title: 'selectionChanged()', fire: () => new UISelectionFeedbackGenerator().selectionChanged() }]),
};

export const NotificationFeedback: StoryObj = {
  name: 'UINotificationFeedbackGenerator',
  parameters: doc(`Success, warning and error patterns. Usage:

\`\`\`ts
new UINotificationFeedbackGenerator().notificationOccurred('success');
\`\`\``),
  render: () => hapticPad('Notification', (['success', 'warning', 'error'] as const).map((t) => ({ title: t, fire: () => new UINotificationFeedbackGenerator().notificationOccurred(t) }))),
};

export const ToolTip: StoryObj = {
  name: 'UIToolTipInteraction',
  parameters: doc(`Shows a bubble after the pointer rests for about a second; neighbours then show faster. The bubble styling is an approximation (no UIKit probe). Usage:

\`\`\`ts
const tip = new UIToolTipInteraction('Add Issue');
tip.attach(button);                  // view.addInteraction(tip)
// per-location content:
tip.delegate = { toolTipInteraction_configurationAt: (_, p) => p.x < 20 ? { toolTip: 'Left edge' } : null };
\`\`\``),
  render: () => screen('Tooltip', html`<ui-button title="Hover me for a second" ${ref((el) => { if (el) new UIToolTipInteraction('Add Issue').attach(el as HTMLElement); })}></ui-button>
    ${out('Rest the mouse over the button.')}`),
};
