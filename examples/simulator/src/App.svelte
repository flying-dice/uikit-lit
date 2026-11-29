<script lang="ts">
  import Device from './lib/Device.svelte';
  import { system, type DeviceName } from './lib/system';
  import './apps';

  let s = $state({ ...system.state });
  $effect(() => system.observe((v) => (s = { ...v })));

  let fit = $state(true);
  let device: ReturnType<typeof Device> | undefined = $state();
  const devices: DeviceName[] = ['iPhone 16 Pro', 'iPad Pro 13-inch (M4)'];

  function onKey(e: KeyboardEvent) {
    // ⌘⇧H — Home, as in Xcode's Simulator
    if (e.metaKey && e.shiftKey && e.key.toLowerCase() === 'h') { e.preventDefault(); device?.goHome(); }
  }
</script>

<svelte:window onkeydown={onKey} />

<div class="sim">
  <header>
    <strong>uikit-lit Simulator</strong>
    <span class="spacer"></span>
    <select value={s.device} onchange={(e) => system.update({ device: e.currentTarget.value as DeviceName })} aria-label="Device">
      {#each devices as d}<option value={d}>{d}</option>{/each}
    </select>
    <button onclick={() => system.update({ orientation: s.orientation === 'portrait' ? 'landscape' : 'portrait' })}>
      Rotate ({s.orientation})
    </button>
    <button onclick={() => system.update({ appearance: s.appearance === 'light' ? 'dark' : 'light' })}>
      {s.appearance === 'light' ? 'Dark' : 'Light'} Appearance
    </button>
    <label><input type="checkbox" bind:checked={fit} /> Fit</label>
    <button onclick={() => device?.goHome()} title="Home (⌘⇧H)">Home</button>
  </header>
  <main><Device bind:this={device} {fit} /></main>
</div>

<style>
  .sim { display: flex; flex-direction: column; height: 100%; }
  header { display: flex; align-items: center; gap: 10px; padding: 8px 14px; background: #2c2c2e; border-bottom: 1px solid #3a3a3c; flex: none; }
  header .spacer { flex: 1; }
  header button, header select { font: inherit; color: inherit; background: #3a3a3c; border: 1px solid #48484a; border-radius: 7px; padding: 4px 10px; }
  header button:hover { background: #48484a; }
  label { display: flex; align-items: center; gap: 4px; }
  main { flex: 1; min-height: 0; position: relative; }
</style>
