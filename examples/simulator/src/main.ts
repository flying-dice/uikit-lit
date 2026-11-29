import 'uikit-lit';
import { mount } from 'svelte';
import { loadSymbols } from './lib/symbols';
import App from './App.svelte';

await loadSymbols();
mount(App, { target: document.getElementById('app')! });
