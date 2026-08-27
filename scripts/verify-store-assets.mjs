import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

async function assertPngSize(path, width, height) {
  const image = await readFile(path);
  assert(image.subarray(1, 4).toString() === 'PNG', `${path} is not a PNG file.`);
  assert(image.readUInt32BE(16) === width, `${path} must be ${width}px wide.`);
  assert(image.readUInt32BE(20) === height, `${path} must be ${height}px high.`);
}

const root = process.cwd();

await assertPngSize(resolve(root, 'public/icons/icon-128.png'), 128, 128);
await assertPngSize(resolve(root, 'store/assets/screenshot-01-today.png'), 1280, 800);
await assertPngSize(resolve(root, 'store/assets/promo-small.png'), 440, 280);

console.log('Verified Chrome Web Store icon, screenshot, and promotional tile dimensions.');
