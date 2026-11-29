import { registerApp } from '../lib/apps';
import { createSettingsApp } from './settings/settings';

registerApp({
  id: 'com.example.settings',
  name: 'Settings',
  symbol: 'gear',
  colors: ['#A7A7AD', '#6E6E73'],
  inDock: true,
  create: (ctx) => createSettingsApp(ctx.system),
});
