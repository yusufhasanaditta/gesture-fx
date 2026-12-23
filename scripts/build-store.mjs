// Turns dist-ext/ into the zip for the Chrome Web Store (manifest.json at the top level of the zip).
// Run through `npm run build:store`, which builds dist-ext/ first.
import { cp, mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const stage = join(root, 'dist-store', 'package');
await rm(join(root, 'dist-store'), { recursive: true, force: true });
await mkdir(stage, { recursive: true });
await cp(join(root, 'dist-ext'), stage, { recursive: true });

// Store users don't need the local development addresses.
const file = join(stage, 'manifest.json');
const manifest = JSON.parse(await readFile(file, 'utf8'));
for (const s of manifest.content_scripts) s.matches = ['https://*/*'];
for (const r of manifest.web_accessible_resources) r.matches = ['https://*/*'];
if (manifest.description.length > 132) throw new Error('The store allows at most 132 characters in the description.');
await writeFile(file, JSON.stringify(manifest, null, 2));

const zip = `gesture-fx-webstore-${manifest.version}.zip`;
const target = join('..', zip);
const files = await readdir(stage);
// Windows' own tar can write zip files; elsewhere use zip
if (process.platform === 'win32') execFileSync(join(process.env.SystemRoot, 'System32', 'tar.exe'), ['-a', '-cf', target, ...files], { cwd: stage });
else execFileSync('zip', ['-qr', target, ...files], { cwd: stage });
console.log(`Store zip -> ${join(root, 'dist-store', zip)}`);
