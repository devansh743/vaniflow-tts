import { copyFile, mkdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const publishDirectory = path.join(projectRoot, 'dist');

await mkdir(publishDirectory, { recursive: true });
await copyFile(
  path.join(projectRoot, 'vaniflow_main.html'),
  path.join(publishDirectory, 'index.html')
);

console.log('Prepared Netlify publish directory.');
