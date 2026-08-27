import { execFile } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { basename, resolve } from 'node:path';
import { promisify } from 'node:util';

const run = promisify(execFile);
const root = process.cwd();
const distribution = resolve(root, 'dist');
const release = resolve(root, 'release');
const manifest = JSON.parse(await readFile(resolve(distribution, 'manifest.json'), 'utf8'));
const archive = resolve(release, `Nudge-${manifest.version}.zip`);

await mkdir(release, { recursive: true });
await rm(archive, { force: true });
await rm(`${archive}.sha256`, { force: true });
await run('zip', ['-X', '-q', '-r', archive, '.'], { cwd: distribution });

const { stdout: listing } = await run('unzip', ['-Z1', archive]);
const files = listing.trim().split('\n');
if (!files.includes('manifest.json') || files.some((file) => file.startsWith('dist/'))) {
  throw new Error('The Store archive must contain manifest.json at its root.');
}
if (files.some((file) => file.endsWith('.map'))) {
  throw new Error('The Store archive contains source maps.');
}

const bytes = await readFile(archive);
const checksum = createHash('sha256').update(bytes).digest('hex');
await writeFile(`${archive}.sha256`, `${checksum}  ${basename(archive)}\n`);

console.log(`Created ${archive}`);
console.log(`SHA-256 ${checksum}`);
