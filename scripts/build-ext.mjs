// Builds the unpacked Chrome extension into dist-ext/.
import { build } from 'vite';
import { readFile, writeFile, copyFile, cp, mkdir, rm, access } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const out = join(root, 'dist-ext');
const r = (...p) => join(root, ...p);

try { for (const f of ['gesture_recognizer.task', 'selfie_segmenter.tflite', 'blaze_face_short_range.tflite']) await access(r('public', 'models', f)); }
catch { console.error('Models missing. Run `npm run models` first.'); process.exit(1); }

await rm(out, { recursive: true, force: true });

await build({
  configFile: false,
  logLevel: 'warn',
  publicDir: false,
  build: {
    outDir: out,
    emptyOutDir: false,
    minify: true,
    lib: { entry: r('extension', 'inject-src.js'), formats: ['iife'], name: 'GestureFX', fileName: () => 'inject-core.js' },
  },
});

// Prepend the MediaPipe wasm loader (so the page never has to load a script from the extension URL).
const loader = await readFile(r('node_modules', '@mediapipe', 'tasks-vision', 'wasm', 'vision_wasm_internal.js'), 'utf8');
const core = await readFile(join(out, 'inject-core.js'), 'utf8');
const wrapped =
  `(function(){var exports,module,define;\n${loader}\n;self.__gfxModuleFactory=ModuleFactory;})();\n${core}`;
await writeFile(join(out, 'inject.js'), wrapped);
await rm(join(out, 'inject-core.js'));

for (const f of ['manifest.json', 'bridge.js', 'popup.html', 'popup.js', 'THIRD_PARTY_NOTICES.txt']) await copyFile(r('extension', f), join(out, f));
await cp(r('extension', 'icons'), join(out, 'icons'), { recursive: true });
await mkdir(join(out, 'models'), { recursive: true });
await mkdir(join(out, 'wasm'), { recursive: true });
for (const f of ['gesture_recognizer.task', 'selfie_segmenter.tflite', 'blaze_face_short_range.tflite']) await copyFile(r('public', 'models', f), join(out, 'models', f));
await copyFile(r('node_modules', '@mediapipe', 'tasks-vision', 'wasm', 'vision_wasm_internal.wasm'), join(out, 'wasm', 'vision_wasm_internal.wasm'));

console.log(`Extension built -> ${out}\nIn chrome://extensions: Developer mode ON -> Load unpacked -> pick exactly that folder.`);
