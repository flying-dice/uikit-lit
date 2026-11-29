/// <reference types="vite/client" />
import 'uikit-lit';
import { mount } from 'svelte';
import App from './App.svelte';

// Apple's SF Symbols and SF fonts, when extracted on this machine (apple-assets/, git-ignored; README → Apple assets).
// Matches nothing in a checkout without them, which runs on the open alternatives.
import.meta.glob('../../../apple-assets/*.register.ts', { eager: true });

mount(App, { target: document.getElementById('app')! });
