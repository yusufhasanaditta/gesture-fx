// Downloads the MediaPipe model files once and copies the wasm runtime into public/.
import { mkdir, writeFile, copyFile, readdir, access } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const modelsDir = join(root, 'public', 'models');
const wasmDir = join(root, 'public', 'wasm');

const MODELS = {
  'gesture_recognizer.task':
    'https://storage.googleapis.com/mediapipe-models/gesture_recognizer/gesture_recognizer/float16/1/gesture_recognizer.task',
  'selfie_segmenter.tflite':
    'https://storage.googleapis.com/mediapipe-models/image_segmenter/selfie_segmenter/float16/latest/selfie_segmenter.tflite',
  'blaze_face_short_range.tflite':
    'https://storage.googleapis.com/mediapipe-models/face_detector/blaze_face_short_range/float16/latest/blaze_face_short_range.tflite',
};

await mkdir(modelsDir, { recursive: true });
await mkdir(wasmDir, { recursive: true });

for (const [name, url] of Object.entries(MODELS)) {
  const dest = join(modelsDir, name);
  try { await access(dest); console.log(`ok ${name} (cached)`); continue; } catch {}
  process.stdout.write(`downloading ${name} ... `);
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Failed to download ${url}: ${res.status}`);
  await writeFile(dest, Buffer.from(await res.arrayBuffer()));
  console.log('done');
}

const src = join(root, 'node_modules', '@mediapipe', 'tasks-vision', 'wasm');
for (const f of await readdir(src)) await copyFile(join(src, f), join(wasmDir, f));
console.log('ok wasm runtime copied to public/wasm');
