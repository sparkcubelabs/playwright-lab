import { build } from 'vite';
import { resolve } from 'node:path';
import { rename } from 'node:fs/promises';
const root = import.meta.dirname;
const outDir = resolve(root, 'dist/board');
await build({ root, build: { outDir, rolldownOptions: { input: resolve(root, 'board.html') } } });
await rename(resolve(outDir, 'board.html'), resolve(outDir, 'index.html'));
