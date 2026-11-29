/**
 * Simulated system settings (the parts of iOS that Settings changes and every app observes through traits).
 * Plain TypeScript with an EventTarget so apps written with uikit-lit don't depend on Svelte.
 */
import type { UIContentSizeCategory } from 'uikit-lit';

export type DeviceName = 'iPhone 16 Pro' | 'iPad Pro 13-inch (M4)';
export type Appearance = 'light' | 'dark';

export interface SystemState {
  device: DeviceName;
  orientation: 'portrait' | 'landscape';
  appearance: Appearance;
  contentSizeCategory: UIContentSizeCategory;
  boldText: boolean;
  increaseContrast: boolean;
  airplaneMode: boolean;
  wifi: boolean;
  bluetooth: boolean;
  deviceName: string;
}

const KEY = 'uikit-lit-simulator.system';

const defaults: SystemState = {
  device: 'iPhone 16 Pro',
  orientation: 'portrait',
  appearance: 'light',
  contentSizeCategory: 'large',
  boldText: false,
  increaseContrast: false,
  airplaneMode: false,
  wifi: true,
  bluetooth: true,
  deviceName: 'Simulator',
};

function load(): SystemState {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? 'null');
    return saved ? { ...defaults, ...saved } : { ...defaults };
  } catch {
    return { ...defaults };
  }
}

export class SystemSettings extends EventTarget {
  #state = load();

  get state(): Readonly<SystemState> { return this.#state; }

  update(patch: Partial<SystemState>) {
    this.#state = { ...this.#state, ...patch };
    try { localStorage.setItem(KEY, JSON.stringify(this.#state)); } catch { /* private mode: settings last for the session */ }
    this.dispatchEvent(new Event('change'));
  }

  /** Subscribe to changes; returns an unsubscribe function. */
  observe(fn: (s: Readonly<SystemState>) => void): () => void {
    const h = () => fn(this.#state);
    this.addEventListener('change', h);
    return () => this.removeEventListener('change', h);
  }
}

export const system = new SystemSettings();
