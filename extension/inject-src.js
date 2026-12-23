// Runs in the page's MAIN world. Wraps getUserMedia so call apps receive the effected camera.
import { createEngine } from '../src/engine/index.js';
import { getSharedVision } from '../src/engine/vision.js';

(function () {
  if (window.__gfxInstalled || !navigator.mediaDevices?.getUserMedia) return;
  window.__gfxInstalled = true;

  const md = navigator.mediaDevices;
  const originalGUM = md.getUserMedia.bind(md);
  const engines = new Set();
  let enabled = document.documentElement.dataset.gfxEnabled !== 'false';
  let assetsPromise = null;

  // ---- talk to the extension's isolated-world bridge ----
  function getAssets() {
    if (!assetsPromise) {
      assetsPromise = new Promise((resolve, reject) => {
        const onMsg = (e) => {
          if (e.source !== window || e.data?.__gfx !== 'assets') return;
          window.removeEventListener('message', onMsg);
          e.data.error ? reject(new Error(e.data.error)) : resolve(e.data);
        };
        window.addEventListener('message', onMsg);
        window.postMessage({ __gfx: 'need-assets' }, '*');
      });
      assetsPromise.catch(() => { assetsPromise = null; });
    }
    return assetsPromise;
  }

  window.addEventListener('message', (e) => {
    if (e.source !== window || !e.data?.__gfx) return;
    const { __gfx: type } = e.data;
    if (type === 'enabled') {
      enabled = !!e.data.value;
      engines.forEach((en) => en.setEnabled(enabled));
    } else if (type === 'trigger') {
      engines.forEach((en) => en.trigger(e.data.effect));
    } else if (type === 'capture-bg') {
      engines.forEach((en) => en.captureBackground());
    } else if (type === 'status?') {
      const en = [...engines].at(-1);
      window.postMessage({
        __gfx: 'status', active: engines.size, enabled,
        fps: en ? Math.round(en.state.fps) : 0, ms: en ? Math.round(en.state.procMs) : 0,
        room: en ? en.state.room : 'none',
      }, '*');
    }
  });

  /** Make the generated track look like the real camera to the call app. */
  function disguise(outTrack, camTrack) {
    outTrack.getSettings = () => ({ ...camTrack.getSettings() });
    outTrack.getCapabilities = () => camTrack.getCapabilities?.() ?? {};
    outTrack.getConstraints = () => camTrack.getConstraints();
    outTrack.applyConstraints = (c) => camTrack.applyConstraints(c).catch(() => {});
    try { Object.defineProperty(outTrack, 'label', { get: () => camTrack.label }); } catch {}
    const clone = outTrack.clone;          // copies (Meet makes many) look real too
    outTrack.clone = () => disguise(clone(), camTrack);
    return outTrack;
  }

  // Warm up models shortly after the page loads, so turning the camera on is instant.
  function makeVisionOpts(a) {
    return {
      preloaded: {
        moduleFactory: self.__gfxModuleFactory,
        wasmBinary: a.wasmBinary,
        gestureModel: a.gestureModel,
        segmenterModel: a.segmenterModel,
        faceModel: a.faceModel,
      },
    };
  }
  // The extension runs on every site, but only known call / video-chat sites preload the models
  // (about 20 MB in memory). Anywhere else they load the first time the page turns the camera on.
  const CALL_SITES = /(^|\.)(meet\.google\.com|zoom\.us|teams\.microsoft\.com|teams\.live\.com|discord\.com|whereby\.com|meet\.jit\.si|ome\.tv|chatroulette\.com|localhost)$/;
  setTimeout(() => {
    if (enabled && window === window.top && CALL_SITES.test(location.hostname)) getAssets().then((a) => getSharedVision(makeVisionOpts(a))).catch(() => {});
  }, 2500);

  md.getUserMedia = async function (constraints) {
    const stream = await originalGUM(constraints);
    const camTrack = stream.getVideoTracks()[0];
    if (!enabled || !constraints?.video || !camTrack) return stream; // audio-only etc. pass through

    try {
      const a = await getAssets();
      const engine = await createEngine(camTrack, {
        ...makeVisionOpts(a),
        onEvent: (ev) => {
          if (ev.type === 'stopped') engines.delete(engine);
          if (ev.type === 'error') console.warn('[Gesture FX]', ev.error);
        },
      });
      engines.add(engine);
      disguise(engine.track, camTrack);
      return new MediaStream([engine.track, ...stream.getAudioTracks()]);
    } catch (err) {
      console.warn('[Gesture FX] falling back to plain camera:', err);
      return stream;
    }
  };
})();
