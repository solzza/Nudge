import { readFile, readdir, stat } from 'node:fs/promises';
import { resolve } from 'node:path';

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

async function filesBelow(directory, prefix = '') {
  const entries = await readdir(directory, { withFileTypes: true });
  const files = await Promise.all(
    entries.map(async (entry) => {
      const relative = prefix ? `${prefix}/${entry.name}` : entry.name;
      return entry.isDirectory()
        ? filesBelow(resolve(directory, entry.name), relative)
        : [relative];
    }),
  );
  return files.flat().sort();
}

async function assertPngSize(path, width, height) {
  const image = await readFile(path);
  assert(image.subarray(1, 4).toString() === 'PNG', `${path} is not a PNG file.`);
  assert(image.readUInt32BE(16) === width, `${path} must be ${width}px wide.`);
  assert(image.readUInt32BE(20) === height, `${path} must be ${height}px high.`);
}

const output = resolve(process.cwd(), 'dist');
const manifest = JSON.parse(await readFile(resolve(output, 'manifest.json'), 'utf8'));
const packageJson = JSON.parse(await readFile(resolve(process.cwd(), 'package.json'), 'utf8'));

assert(manifest.manifest_version === 3, 'The Store package must use Manifest V3.');
assert(manifest.version === packageJson.version, 'Manifest and package versions must match.');
assert(
  typeof manifest.description === 'string' && manifest.description.length <= 132,
  'The manifest description must contain at most 132 characters.',
);
assert(manifest.minimum_chrome_version === '116', 'The minimum Chrome version must remain 116.');
assert(
  JSON.stringify([...manifest.permissions].sort()) ===
    JSON.stringify(['alarms', 'sidePanel', 'storage']),
  'The launch manifest must use only alarms, sidePanel, and storage permissions.',
);
assert(!manifest.externally_connectable, 'External extension messaging is not allowed.');
assert(!manifest.web_accessible_resources, 'Nudge does not need web-accessible resources.');

const contentScript = manifest.content_scripts?.[0];
assert(contentScript, 'The LinkedIn content script is missing.');
assert(
  JSON.stringify(contentScript.matches) === JSON.stringify(['https://www.linkedin.com/*']),
  'The LinkedIn host scope changed. Review it before release.',
);
assert(contentScript.all_frames === true, 'LinkedIn preload-frame support requires all_frames.');

const manifestFiles = [
  manifest.background.service_worker,
  manifest.side_panel.default_path,
  ...Object.values(manifest.icons),
  ...manifest.content_scripts.flatMap((entry) => entry.js),
  ...(manifest.web_accessible_resources ?? []).flatMap((entry) => entry.resources),
];

for (const file of manifestFiles) {
  await readFile(resolve(output, file));
}

const packagedFiles = await filesBelow(output);
assert(
  packagedFiles.every((file) => !file.endsWith('.map')),
  'Source maps must not be included in the Store package.',
);
assert(
  packagedFiles.every((file) => /\.(?:css|html|js|json|png)$/.test(file)),
  'The Store package contains an unexpected file type.',
);

const browserBundles = packagedFiles.filter((file) => file.endsWith('.js'));
for (const file of browserBundles) {
  const source = await readFile(resolve(output, file), 'utf8');
  if (/\bprocess\.env\b/.test(source)) {
    throw new Error(
      `${file} contains process.env, which is not available in Chrome extension contexts.`,
    );
  }
  if (/\beval\s*\(|\bnew\s+Function\s*\(/.test(source)) {
    throw new Error(`${file} contains runtime code evaluation.`);
  }
  if (/sourceMappingURL/.test(source)) {
    throw new Error(`${file} references a source map.`);
  }
}

const sidePanelHtml = await readFile(resolve(output, manifest.side_panel.default_path), 'utf8');
assert(!/<script[^>]+src=["']https?:/i.test(sidePanelHtml), 'Remote scripts are not allowed.');

for (const size of [16, 32, 48, 128]) {
  await assertPngSize(resolve(output, manifest.icons[String(size)]), size, size);
}

const totalBytes = (
  await Promise.all(packagedFiles.map((file) => stat(resolve(output, file))))
).reduce((total, file) => total + file.size, 0);
console.log(
  `Verified ${packagedFiles.length} Store files, browser-safe bundles, permissions, icons, and manifest (${(totalBytes / 1024).toFixed(1)} KB).`,
);
