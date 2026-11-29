import { registerApp } from '../lib/apps';
import { createSettingsApp } from './settings/settings';
import { AppDelegate } from '../../../projects/web/Sources/App/AppDelegate';

registerApp({
  id: 'com.example.settings',
  name: 'Settings',
  symbol: 'gear',
  colors: ['#A7A7AD', '#6E6E73'],
  inDock: true,
  create: (ctx) => createSettingsApp(ctx.system),
});

registerApp({
  id: 'com.example.projects',
  name: 'Projects',
  symbol: 'square.stack.3d.up',
  colors: ['#4DA3FF', '#0A63E0'],
  inDock: true,
  create: () => AppDelegate.main(),
});
