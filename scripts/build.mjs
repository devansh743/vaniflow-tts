import { copyFile, cp, mkdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const publishDirectory = path.join(projectRoot, 'dist');

await mkdir(publishDirectory, { recursive: true });
await copyFile(
  path.join(projectRoot, 'vaniflow_main.html'),
  path.join(publishDirectory, 'index.html')
);
await cp(
  path.join(projectRoot, 'local-tts'),
  path.join(publishDirectory, 'local-tts'),
  { recursive: true }
);
await Promise.all(['LICENSE', 'THIRD_PARTY_NOTICES.md'].map((fileName) => copyFile(
  path.join(projectRoot, fileName),
  path.join(publishDirectory, fileName)
)));

console.log('Prepared Netlify page, local TTS runtime, and license notices.');
