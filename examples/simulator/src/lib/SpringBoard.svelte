<script lang="ts">
  import { continuousRoundedRectPath } from 'uikit-lit';
  import type { AppDefinition } from './apps';

  let { apps, idiom, landscape, dark, onlaunch, registerIcon }: {
    apps: AppDefinition[];
    idiom: 'phone' | 'pad';
    landscape: boolean;
    dark: boolean;
    onlaunch: (app: AppDefinition) => void;
    registerIcon: (id: string, el: HTMLElement) => void;
  } = $props();

  // Home screen geometry (system UI, not probed): icon size, columns and paddings per idiom/orientation.
  const g = $derived(idiom === 'pad'
    ? { icon: 80, cols: landscape ? 8 : 6, top: 80, side: landscape ? 120 : 70, rowGap: 36, dockPad: 16, dockBottom: 16, dockRadius: 30, label: 13 }
    : { icon: 62, cols: landscape ? 7 : 4, top: landscape ? 24 : 78, side: landscape ? 90 : 26, rowGap: 28, dockPad: 15, dockBottom: 11, dockRadius: 38, label: 12 });

  const grid = $derived(apps.filter((a) => !a.inDock));
  const dock = $derived(apps.filter((a) => a.inDock));
  const mask = $derived(`path('${continuousRoundedRectPath(0, 0, g.icon, g.icon, g.icon * 0.2237)}')`);

  function reg(node: HTMLElement, id: string) { registerIcon(id, node); }
</script>

<div class="board" class:dark>
  <div class="grid" style="padding:{g.top}px {g.side}px 0;grid-template-columns:repeat({g.cols}, {g.icon}px);row-gap:{g.rowGap}px">
    {#each grid as app (app.id)}
      {@render icon(app, true)}
    {/each}
  </div>

  <div class="bottom" style="bottom:{g.dockBottom}px">
    <div class="search-pill"><ui-image-view image="magnifyingglass" point-size="12" symbol-weight="semibold" tint-color="#fff"></ui-image-view>Search</div>
    {#if dock.length}
      <div class="dock" style="padding:{g.dockPad}px;border-radius:{g.dockRadius}px;gap:{idiom === 'pad' ? 24 : 28}px">
        {#each dock as app (app.id)}
          {@render icon(app, false)}
        {/each}
      </div>
    {/if}
  </div>
</div>

{#snippet icon(app: AppDefinition, labelled: boolean)}
  <button class="icon" style="width:{g.icon}px" onclick={() => onlaunch(app)} aria-label={app.name}>
    <span class="squircle" use:reg={app.id}
      style="width:{g.icon}px;height:{g.icon}px;clip-path:{mask};background:linear-gradient({app.colors[0]}, {app.colors[1]})">
      <ui-image-view image={app.symbol} point-size={Math.round(g.icon * 0.46)} symbol-weight="medium" tint-color={app.glyphColor ?? '#fff'}></ui-image-view>
    </span>
    {#if labelled}<span class="label" style="font-size:{g.label}px">{app.name}</span>{/if}
  </button>
{/snippet}

<style>
  /* Wallpaper: our own gradient, not Apple's artwork. */
  .board { position: absolute; inset: 0; overflow: hidden; user-select: none; -webkit-user-select: none;
    background:
      radial-gradient(120% 70% at 15% 10%, #5b8cff 0%, transparent 60%),
      radial-gradient(90% 60% at 90% 30%, #b06bff 0%, transparent 60%),
      radial-gradient(120% 80% at 50% 110%, #ff8a5c 0%, transparent 65%),
      #3b3f8f; }
  .board.dark {
    background:
      radial-gradient(120% 70% at 15% 10%, #24408a 0%, transparent 60%),
      radial-gradient(90% 60% at 90% 30%, #4b2a80 0%, transparent 60%),
      radial-gradient(120% 80% at 50% 110%, #7a3420 0%, transparent 65%),
      #14162e; }
  .grid { display: grid; justify-content: space-between; align-content: start; }
  .icon { all: unset; display: flex; flex-direction: column; align-items: center; gap: 6px; cursor: default; }
  .icon:active .squircle { filter: brightness(0.7); }
  .squircle { display: flex; align-items: center; justify-content: center; box-shadow: 0 1px 2px rgba(0, 0, 0, 0.15); }
  .label { color: #fff; font-family: system-ui, -apple-system, sans-serif; text-shadow: 0 1px 2px rgba(0, 0, 0, 0.35); white-space: nowrap; }
  .bottom { position: absolute; left: 0; right: 0; display: flex; flex-direction: column; align-items: center; gap: 14px; }
  .search-pill { display: flex; align-items: center; gap: 4px; padding: 6px 12px; border-radius: 100px; color: #fff;
    font: 600 12px system-ui, -apple-system, sans-serif; background: rgba(255, 255, 255, 0.22);
    -webkit-backdrop-filter: blur(20px) saturate(1.6); backdrop-filter: blur(20px) saturate(1.6); }
  .dock { display: flex; background: rgba(255, 255, 255, 0.24); -webkit-backdrop-filter: blur(30px) saturate(1.8); backdrop-filter: blur(30px) saturate(1.8); }
  .dark .dock, .dark .search-pill { background: rgba(255, 255, 255, 0.14); }
</style>
