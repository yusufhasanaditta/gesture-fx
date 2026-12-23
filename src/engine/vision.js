import { FaceDetector, FilesetResolver, GestureRecognizer, ImageSegmenter } from '@mediapipe/tasks-vision';

/**
 * Loads the hand-gesture recognizer, the person segmenter and the face finder.
 *
 * opts.assetBase   URL prefix containing models/ and wasm/ (demo page path)
 * opts.preloaded   { moduleFactory, wasmBinary, gestureModel, segmenterModel, faceModel }
 *                  used by the Chrome extension, where the page's CSP may block
 *                  loading scripts/files from the extension URL directly.
 */
export async function createVision({ assetBase = '/', preloaded = null } = {}) {
  const base = assetBase.endsWith('/') ? assetBase : assetBase + '/';

  let fileset;
  const prime = () => {
    if (!preloaded) return;
    // MediaPipe clears these after every task creation, so set them each time.
    self.ModuleFactory = preloaded.moduleFactory;
    self.Module = { wasmBinary: preloaded.wasmBinary };
  };

  if (preloaded) {
    fileset = { wasmLoaderPath: '', wasmBinaryPath: 'vision_wasm_internal.wasm' };
  } else {
    fileset = await FilesetResolver.forVisionTasks(base + 'wasm');
  }

  const asset = (key, file) =>
    preloaded ? { modelAssetBuffer: new Uint8Array(preloaded[key]) } : { modelAssetPath: base + 'models/' + file };

  const delegate = 'GPU';

  prime();
  const gestures = await GestureRecognizer.createFromOptions(fileset, {
    baseOptions: { ...asset('gestureModel', 'gesture_recognizer.task'), delegate },
    runningMode: 'VIDEO',
    numHands: 2,
    minHandDetectionConfidence: 0.6,
    minHandPresenceConfidence: 0.6,
    minTrackingConfidence: 0.5,
  });

  prime();
  const segmenter = await ImageSegmenter.createFromOptions(fileset, {
    baseOptions: { ...asset('segmenterModel', 'selfie_segmenter.tflite'), delegate },
    runningMode: 'VIDEO',
    outputCategoryMask: false,
    outputConfidenceMasks: true,
  });

  prime();
  const faces = await FaceDetector.createFromOptions(fileset, {
    baseOptions: { ...asset('faceModel', 'blaze_face_short_range.tflite'), delegate },
    runningMode: 'VIDEO',
    minDetectionConfidence: 0.5,
  });

  // MediaPipe needs strictly increasing timestamps per task (shared across engines)
  let lastTs = 0;
  const nextTs = () => (lastTs = Math.max(performance.now(), lastTs + 1));

  /** @returns {{ name: string|null, score: number, hands: Array<Array<{x:number,y:number}>> }} */
  function detectGesture(video) {
    const r = gestures.recognizeForVideo(video, nextTs());
    let name = null, score = 0;
    for (const list of r.gestures) {
      const top = list[0];
      if (top && top.categoryName !== 'None' && top.score > score) {
        name = top.categoryName;
        score = top.score;
      }
    }
    return { name, score, hands: r.landmarks || [] };
  }

  /** Calls onMask(float32 person-confidence array, width, height) synchronously. */
  function segment(video, onMask) {
    segmenter.segmentForVideo(video, nextTs(), (result) => {
      const mask = result.confidenceMasks?.[0];
      if (mask) onMask(mask.getAsFloat32Array(), mask.width, mask.height);
    });
  }

  /** The biggest face as two eye points in 0..1 picture coordinates (left of the picture first), or null. */
  function detectFace(video) {
    let best = null, area = 0;
    for (const d of faces.detectForVideo(video, nextTs()).detections) {
      const a = d.boundingBox.width * d.boundingBox.height;
      if (a > area && d.keypoints.length >= 2) { area = a; best = d.keypoints; }
    }
    return best && [best[0], best[1]].sort((p, q) => p.x - q.x);
  }

  function close() {
    faces.close();
    gestures.close();
    segmenter.close();
  }

  // Warm-up: the first inference compiles GPU shaders (can take seconds).
  // Do it now on a blank image so the live camera never stalls.
  const warm = document.createElement('canvas');
  warm.width = 256; warm.height = 144;
  warm.getContext('2d').fillRect(0, 0, 256, 144);
  try { detectGesture(warm); segment(warm, () => {}); detectFace(warm); } catch {}

  return { detectGesture, segment, detectFace, close };
}

let shared = null;
/** One warm vision instance per page: the 2nd camera request (Meet does this a lot) starts instantly. */
export function getSharedVision(opts) {
  if (!shared) {
    shared = createVision(opts);
    shared.catch(() => { shared = null; });
  }
  return shared;
}
