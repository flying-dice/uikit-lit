import { lstat, realpath, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = await realpath(fileURLToPath(new URL('../', import.meta.url)));
const dist = join(root, 'dist');
const target = await lstat(dist).catch(error => {
  if (error.code !== 'ENOENT') throw error;
});
if (target) {
  if (!target.isDirectory() || target.isSymbolicLink()) throw new Error('Expected dist to be a local output directory');
  await rm(dist, { recursive: true });
}
