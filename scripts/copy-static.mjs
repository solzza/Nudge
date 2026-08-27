import { cp, mkdir } from 'node:fs/promises';
import { resolve } from 'node:path';

const root = process.cwd();
const output = resolve(root, 'dist');

await mkdir(resolve(output, 'icons'), { recursive: true });
await cp(resolve(root, 'public/manifest.json'), resolve(output, 'manifest.json'));
await cp(resolve(root, 'public/icons'), resolve(output, 'icons'), { recursive: true });
