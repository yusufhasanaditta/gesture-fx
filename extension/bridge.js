// Isolated-world content script: hands model files to the MAIN-world script and relays popup commands.
(function () {
  const root = document.documentElement;

  chrome.storage.local.get({ enabled: true }, ({ enabled }) => {
    root.dataset.gfxEnabled = String(enabled);
    window.postMessage({ __gfx: 'enabled', value: enabled }, '*');
  });

  chrome.storage.onChanged.addListener((changes) => {
    if (changes.enabled) {
      root.dataset.gfxEnabled = String(changes.enabled.newValue);
      window.postMessage({ __gfx: 'enabled', value: changes.enabled.newValue }, '*');
    }
  });

  let assets = null;
  async function loadAssets() {
    const get = (p) => fetch(chrome.runtime.getURL(p)).then((r) => {
      if (!r.ok) throw new Error(`missing ${p}`);
      return r.arrayBuffer();
    });
    const [wasmBinary, gestureModel, segmenterModel, faceModel] = await Promise.all([
      get('wasm/vision_wasm_internal.wasm'),
      get('models/gesture_recognizer.task'),
      get('models/selfie_segmenter.tflite'),
      get('models/blaze_face_short_range.tflite'),
    ]);
    return { wasmBinary, gestureModel, segmenterModel, faceModel };
  }

  window.addEventListener('message', async (e) => {
    if (e.source !== window || e.data?.__gfx !== 'need-assets') return;
    try {
      assets ??= loadAssets();
      const a = await assets;
      // copy so each request gets its own transferable buffers
      const msg = {
        __gfx: 'assets',
        wasmBinary: a.wasmBinary.slice(0),
        gestureModel: a.gestureModel.slice(0),
        segmenterModel: a.segmenterModel.slice(0),
        faceModel: a.faceModel.slice(0),
      };
      window.postMessage(msg, '*', [msg.wasmBinary, msg.gestureModel, msg.segmenterModel, msg.faceModel]);
    } catch (err) {
      assets = null;
      window.postMessage({ __gfx: 'assets', error: String(err) }, '*');
    }
  });

  // popup -> page
  chrome.runtime.onMessage.addListener((msg, _sender, reply) => {
    if (msg?.type === 'trigger') window.postMessage({ __gfx: 'trigger', effect: msg.effect }, '*');
    if (msg?.type === 'capture-bg') window.postMessage({ __gfx: 'capture-bg' }, '*');
    if (msg?.type === 'status') {
      const onMsg = (e) => {
        if (e.source !== window || e.data?.__gfx !== 'status') return;
        window.removeEventListener('message', onMsg);
        const s = { active: e.data.active, enabled: e.data.enabled, fps: e.data.fps, ms: e.data.ms, room: e.data.room };
        // Every frame answers; the first answer wins. A frame with live effects answers at once,
        // idle frames wait a little so they don't hide the one that has the camera.
        if (s.active) reply(s);
        else setTimeout(() => reply(s), window === window.top ? 250 : 400);
      };
      window.addEventListener('message', onMsg);
      window.postMessage({ __gfx: 'status?' }, '*');
      return true; // async reply
    }
  });
})();
