<script lang="ts">
  import { onMount } from 'svelte';
  import { devices, postSceneLifecycle } from 'uikit-lit';
  import SpringBoard from './SpringBoard.svelte';
  import { system } from './system';
  import { installedApps, type AppDefinition, type AppContext } from './apps';

  let { fit = true }: { fit?: boolean } = $props();

  let s = $state({ ...system.state });
  $effect(() => system.observe((v) => (s = { ...v })));

  let stage: HTMLElement;
  let win: HTMLElement;
  let appLayer: HTMLElement;
  let stageSize = $state({ width: 0, height: 0 });
  let foreground = $state<string | null>(null);

  /** Running apps stay alive while backgrounded, like suspended iOS processes. */
  const running = new Map<string, HTMLElement>();
  const icons = new Map<string, HTMLElement>();

  const size = $derived.by(() => {
    const d = devices[s.device];
    return s.orientation === 'landscape' ? { width: d.height, height: d.width } : { width: d.width, height: d.height };
  });
  const scale = $derived(fit && stageSize.width ? Math.min(1, (stageSize.width - 60) / size.width, (stageSize.height - 60) / size.height) : 1);

  $effect(() => {
    const ro = new ResizeObserver(([e]) => (stageSize = { width: e.contentRect.width, height: e.contentRect.height }));
    ro.observe(stage);
    return () => ro.disconnect();
  });

  // Switching device "reboots": apps are rebuilt for the new idiom.
  let lastDevice = system.state.device;
  $effect(() => {
    if (s.device !== lastDevice) { lastDevice = s.device; terminateAll(); }
  });

  const ctx: AppContext = { system, goHome: () => goHome() };

  /** The icon's rect in window coordinates (the stage may be scaled). */
  function rectInWindow(el: HTMLElement) {
    const w = win.getBoundingClientRect();
    const r = el.getBoundingClientRect();
    const k = w.width / win.offsetWidth || 1;
    return { x: (r.left - w.left) / k, y: (r.top - w.top) / k, w: r.width / k, h: r.height / k };
  }

  /** The app frame zooms out of / into its icon: a uniformly scaled square crop that grows to the full screen. */
  function zoom(frame: HTMLElement, icon: HTMLElement | undefined, opening: boolean) {
    const W = win.offsetWidth, H = win.offsetHeight;
    const r = icon ? rectInWindow(icon) : { x: W / 2 - 32, y: H / 2 - 32, w: 64, h: 64 };
    const side = Math.min(W, H);
    const k = r.w / side;
    const insetX = (W - side) / 2, insetY = (H - side) / 2;
    const radius = devices[s.device].cornerRadius;
    const small = {
      transform: `translate(${r.x - insetX * k}px, ${r.y - insetY * k}px) scale(${k})`,
      clipPath: `inset(${insetY}px ${insetX}px round ${(r.w * 0.225) / k}px)`,
      opacity: 0.4,
    };
    const full = { transform: 'translate(0px, 0px) scale(1)', clipPath: `inset(0px 0px round ${radius}px)`, opacity: 1 };
    frame.style.transformOrigin = '0 0';
    return frame.animate(opening ? [small, full] : [full, small], {
      duration: opening ? 430 : 380,
      easing: 'cubic-bezier(0.2, 0.85, 0.25, 1)',
    }).finished.catch(() => undefined);
  }

  export function launch(app: AppDefinition) {
    let frame = running.get(app.id);
    const resuming = !!frame && foreground !== app.id;
    if (!frame) {
      frame = document.createElement('div');
      frame.className = 'app-frame';
      frame.dataset.app = app.id;
      frame.append(app.create(ctx));
      appLayer.append(frame);
      running.set(app.id, frame);
    }
    for (const [id, f] of running) f.hidden = id !== app.id;
    foreground = app.id;
    // A suspended app comes back: its scene enters the foreground (UIScene.willEnterForegroundNotification).
    if (resuming) postSceneLifecycle('foreground', frame.firstElementChild);
    void zoom(frame, icons.get(app.id), true);
  }

  export async function goHome() {
    const id = foreground;
    if (!id) return;
    const frame = running.get(id)!;
    foreground = null;
    // The home gesture backgrounds the app's scene (UIScene.didEnterBackgroundNotification).
    postSceneLifecycle('background', frame.firstElementChild);
    await zoom(frame, icons.get(id), false);
    if (foreground !== id) frame.hidden = true;
  }

  function terminateAll() {
    if (foreground) postSceneLifecycle('background', running.get(foreground)?.firstElementChild ?? null);
    for (const f of running.values()) f.remove();
    running.clear();
    foreground = null;
  }

  // `?launch=<app id>` opens an app at startup (scripted screenshots; xcrun simctl launch on a real simulator).
  onMount(() => {
    const id = new URLSearchParams(location.search).get('launch');
    const app = id ? installedApps().find((a) => a.id === id) : undefined;
    if (app) requestAnimationFrame(() => launch(app));
  });

  // Home indicator gesture: drag up from the bottom edge.
  let dragStart: number | null = null;
  function grabDown(e: PointerEvent) { dragStart = e.clientY; (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId); }
  function grabMove(e: PointerEvent) {
    if (dragStart !== null && dragStart - e.clientY > 40 * scale) { dragStart = null; void goHome(); }
  }
  function grabUp() { dragStart = null; }
</script>

<div class="stage" bind:this={stage}>
  <div style="width:{size.width * scale}px;height:{size.height * scale}px;flex:none">
  <div class="device" style="width:{size.width}px;height:{size.height}px;transform:scale({scale})">
    <ui-window bind:this={win} device={s.device} orientation={s.orientation} user-interface-style={s.appearance}
      preferred-content-size-category={s.contentSizeCategory} legibility-weight={s.boldText ? 'bold' : 'regular'} accessibility-contrast={s.increaseContrast ? 'high' : 'normal'}
      status-bar-style={foreground ? 'default' : 'lightContent'} bezel>
      <SpringBoard apps={installedApps()} idiom={devices[s.device].idiom} landscape={s.orientation === 'landscape'}
        dark={s.appearance === 'dark'} onlaunch={launch} registerIcon={(id, el) => icons.set(id, el)} />
      <div class="app-layer" bind:this={appLayer}></div>
      {#if foreground}
        <div class="home-grabber" role="button" tabindex="-1" aria-label="Home"
          onpointerdown={grabDown} onpointermove={grabMove} onpointerup={grabUp} onpointercancel={grabUp}></div>
      {/if}
    </ui-window>
  </div>
  </div>
</div>

<style>
  .stage { position: absolute; inset: 0; display: flex; align-items: center; justify-content: center; overflow: auto; }
  .device { transform-origin: 0 0; }
  .app-layer { position: absolute; inset: 0; pointer-events: none; }
  .app-layer :global(.app-frame) { position: absolute; inset: 0; pointer-events: auto; overflow: hidden; background: var(--ui-color-system-background); }
  .app-layer :global(.app-frame[hidden]) { display: none; }
  .home-grabber { position: absolute; left: 0; right: 0; bottom: 0; height: 28px; z-index: 950; cursor: ns-resize; touch-action: none; }
</style>
