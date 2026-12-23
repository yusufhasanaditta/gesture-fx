import { getSharedVision } from './vision.js';
import { createCompositor } from './compositor.js';
import { createGestureGate } from './gestureGate.js';

/** Which gesture triggers which effect, and how long it must be held. */
export const GESTURE_MAP = {
  Open_Palm:   { effect: 'vanish', holdMs: 900, cooldownMs: 1500, label: 'Vanish' },
  Victory:     { effect: 'clones', holdMs: 600, cooldownMs: 1500, label: 'Shadow Clones' },
  Thumb_Up:    { effect: 'eyes',   holdMs: 500, cooldownMs: 1500, label: 'Sparkle Eyes' },
  Thumb_Down:  { effect: 'cry',    holdMs: 500, cooldownMs: 1500, label: 'Waterfall Tears' },
  Pointing_Up: { effect: 'aura',   holdMs: 600, cooldownMs: 1500, label: 'Power Aura' },
  ILoveYou:    { effect: 'chibi',  holdMs: 600, cooldownMs: 1500, label: 'Chibi Head' },
  Closed_Fist: { effect: 'impact', holdMs: 700, cooldownMs: 1500, label: 'Impact Punch' },
};

const TOGGLES = ['vanish', 'clones', 'eyes', 'cry', 'aura', 'chibi'];
const FADES = { vanish: 3.5, eyes: 4, cry: 3, aura: 2.5, chibi: 4 }; // speed, per second
const WORDS = ['BAM!', 'BOOM!', 'POW!', 'WHAM!', 'KA-POW!'];
const IMPACT_SEC = 1.25;
const CAPTURE_PATIENCE_MS = 10000; // how long the manual capture waits for you to leave

const SLOW_MS = 40; // if a frame takes longer than this on average, segment less often

/**
 * Wraps a camera track and returns a new track with effects applied.
 * opts: { assetBase, preloaded, maxWidth=640, onEvent(evt) }
 *   evt = { type:'ready'|'gesture'|'trigger'|'state'|'background'|'need-room'|'capture-failed'|'error'|'stopped', ... }
 */
export async function createEngine(sourceTrack, opts = {}) {
  const { maxWidth = 640, onEvent = () => {} } = opts;
  const emit = (e) => { try { onEvent(e); } catch {} };

  const settings = sourceTrack.getSettings();
  let W = settings.width || 640, H = settings.height || 480;
  if (W > maxWidth) { H = Math.round(H * maxWidth / W); W = maxWidth; }
  W -= W % 2; H -= H % 2; // video encoders like even sizes

  const vision = await getSharedVision(opts);
  const comp = createCompositor(W, H, `${settings.deviceId || ''}|${(W / H).toFixed(2)}`);
  const gate = createGestureGate(GESTURE_MAP);

  const frameCanvas = document.createElement('canvas');
  frameCanvas.width = W; frameCanvas.height = H;
  const fctx = frameCanvas.getContext('2d', { alpha: false, desynchronized: true });
  // segmentation runs on a small copy; the soft mask is upscaled when drawn
  const segCanvas = document.createElement('canvas');
  segCanvas.width = 256; segCanvas.height = Math.round(256 * H / W);
  const sctx = segCanvas.getContext('2d', { alpha: false });

  const state = {
    enabled: true,
    vanish: false, clones: false, eyes: false, cry: false, aura: false, chibi: false,
    room: 'none', // clean picture of the empty room: 'none' | 'waiting' (for you to leave) | 'ready'
    gesture: null, progress: 0, fps: 0, procMs: 0, errors: 0,
  };
  const anim = { vanish: 0, eyes: 0, cry: 0, aura: 0, chibi: 0, impact: null };
  let captureAt = 0;       // manual capture: not before this time (0 = none pending)
  let face = null, faceSeen = 0;
  let lastHands = [];
  let frameNo = 0, lastTs = performance.now();
  let running = true;

  const emitState = () => emit({ type: 'state', state: { ...state } });

  function handPoint(idx) {
    const hand = lastHands[0];
    return hand ? { x: hand[idx].x * W, y: hand[idx].y * H } : null;
  }

  function trigger(effect) {
    if (effect === 'impact') {
      const p = handPoint(9) || { x: W / 2, y: H / 2 };
      anim.impact = { ...p, t: 0, word: WORDS[(Math.random() * WORDS.length) | 0] };
      comp.particles.sparks(p.x, p.y, 0, -1, 20);
    } else if (TOGGLES.includes(effect)) {
      state[effect] = !state[effect];
      if (effect === 'vanish') {
        comp.poof();
        if (state.vanish && !comp.plateClean) emit({ type: 'need-room' });
      }
      if (effect === 'clones') comp.setClones(state.clones);
      if (state[effect] && effect === 'eyes') state.cry = false;   // one pair of eyes at a time
      if (state[effect] && effect === 'cry') state.eyes = false;
    } else return;
    emit({ type: 'trigger', effect });
    emitState();
  }

  function setEnabled(on) {
    state.enabled = !!on;
    if (!on) {
      for (const k of TOGGLES) state[k] = false;
      for (const k in FADES) anim[k] = 0;
      anim.impact = null;
      comp.setClones(false);
    }
    emitState();
  }

  function onKey(e) {
    if (e.altKey && e.shiftKey && (e.key === 'G' || e.key === 'g')) setEnabled(!state.enabled);
  }
  window.addEventListener('keydown', onKey, true);

  /** Follow the face smoothly; keep the last position for a moment if it is lost. */
  function trackFace(now) {
    const eyes = vision.detectFace(segCanvas);
    if (!eyes) {
      if (now - faceSeen > 500) face = null;
      return;
    }
    const [a, b] = eyes.map((p) => ({ x: p.x * W, y: p.y * H }));
    const next = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, d: Math.hypot(b.x - a.x, b.y - a.y), angle: Math.atan2(b.y - a.y, b.x - a.x) };
    faceSeen = now;
    if (!face) { face = next; return; }
    // steady when you sit still, quick when you move
    const q = Math.min(1, 0.35 + Math.hypot(next.x - face.x, next.y - face.y) / Math.max(4, face.d));
    face = {
      x: face.x + (next.x - face.x) * q, y: face.y + (next.y - face.y) * q,
      d: face.d + (next.d - face.d) * 0.3, angle: face.angle + (next.angle - face.angle) * 0.4,
    };
  }

  /** Manual capture: wait for the countdown, then for an empty picture. Never saves you into the room. */
  function pollCapture(now) {
    if (!captureAt || now < captureAt) return;
    if (comp.looksEmpty()) {
      comp.captureBackground(frameCanvas);
      captureAt = 0;
    } else if (now > captureAt + CAPTURE_PATIENCE_MS) {
      captureAt = 0;
      emit({ type: 'capture-failed' });
    }
  }

  /** Effects for one frame. May throw; the caller falls back to the plain frame. */
  function applyEffects(now, dt) {
    if (frameNo % 3 === 0) {
      const g = vision.detectGesture(frameCanvas);
      lastHands = g.hands;
      state.gesture = g.name;
      const fired = gate.update(g.name, now);
      state.progress = gate.progress(now).ratio;
      emit({ type: 'gesture', gesture: g.name, progress: state.progress });
      if (fired) trigger(GESTURE_MAP[fired].effect);
    }

    const faceFx = state.eyes || state.cry || state.chibi || anim.eyes > 0 || anim.cry > 0 || anim.chibi > 0;
    // once fully vanished behind a clean room picture, there is no outline left to track
    const hidden = anim.vanish === 1 && state.vanish && comp.plateClean;
    const active = !hidden && (anim.vanish > 0 || state.vanish || state.aura || state.chibi
      || anim.aura > 0 || anim.chibi > 0 || comp.clonesActive);
    const slow = state.procMs > SLOW_MS;
    // active: every frame (every other if the laptop is struggling); idle: keep learning the room slowly
    const needMask = active ? (!slow || frameNo % 2 === 0) : frameNo % 3 === 1;
    const needFace = faceFx && !hidden && (!slow || frameNo % 2 === 1);
    if (needMask || needFace) sctx.drawImage(frameCanvas, 0, 0, segCanvas.width, segCanvas.height);
    if (needFace) trackFace(now);
    if (needMask) vision.segment(segCanvas, (conf, mw, mh) => comp.updateMasks(conf, mw, mh, lastHands.length));
    pollCapture(now);

    for (const k in FADES) {
      const target = state[k] ? 1 : 0;
      anim[k] += Math.sign(target - anim[k]) * Math.min(Math.abs(target - anim[k]), FADES[k] * dt);
    }
    if (!hidden && state.eyes && face && Math.random() < dt * 9) comp.particles.stars(face.x, face.y, 1, face.d * 2.4);
    if (!hidden && state.aura && Math.random() < dt * 25) {
      comp.particles.sparks(comp.body.cx + (Math.random() - 0.5) * W * 0.5, H, 0, -1, 1);
    }

    comp.render(frameCanvas, { ...anim, face }, dt, needMask);
    if (anim.impact && (anim.impact.t += dt) > IMPACT_SEC) anim.impact = null;

    const roomNow = captureAt ? 'waiting' : comp.plateClean ? 'ready' : 'none';
    if (roomNow !== state.room) {
      state.room = roomNow;
      emit({ type: 'background', room: roomNow });
    }
    return comp.canvas;
  }

  /** Process one camera frame. Never throws: on any error the plain camera frame goes out. */
  function processFrame(source) {
    const now = performance.now();
    const dt = Math.min(0.1, (now - lastTs) / 1000);
    lastTs = now;
    if (dt > 0) state.fps = state.fps * 0.9 + (1 / dt) * 0.1;
    frameNo++;

    fctx.drawImage(source, 0, 0, W, H);
    if (!state.enabled) return frameCanvas;

    try {
      const out = applyEffects(now, dt);
      state.procMs = state.procMs * 0.9 + (performance.now() - now) * 0.1;
      return out;
    } catch (err) {
      state.errors++;
      if (state.errors < 5 || state.errors % 100 === 0) emit({ type: 'error', error: String(err) });
      // a hiccup while you are invisible must not flash the real picture
      return state.vanish && comp.plateClean ? comp.canvas : frameCanvas;
    }
  }

  // ---------- frame pump ----------
  let outTrack;
  let stopPump = () => {};

  if (typeof MediaStreamTrackProcessor !== 'undefined' && typeof MediaStreamTrackGenerator !== 'undefined') {
    // Insertable streams: runs even when the tab is in the background.
    // maxBufferSize 1 = always process the newest frame, drop stale ones (no growing lag).
    const processor = new MediaStreamTrackProcessor({ track: sourceTrack, maxBufferSize: 1 });
    const generator = new MediaStreamTrackGenerator({ kind: 'video' });
    const reader = processor.readable.getReader();
    const writer = generator.writable.getWriter();
    outTrack = generator;
    (async () => {
      while (running) {
        let res;
        try { res = await reader.read(); } catch { break; }
        const frame = res.value;
        if (res.done || !frame) break;
        const ts = frame.timestamp;
        let out;
        try { out = processFrame(frame); } finally { frame.close(); }
        try {
          await writer.write(new VideoFrame(out, { timestamp: ts }));
        } catch { break; } // consumer gone
      }
      stop();
    })();
    stopPump = () => { reader.cancel().catch(() => {}); writer.close().catch(() => {}); };
  } else {
    // Fallback: <video> + canvas.captureStream()
    const video = document.createElement('video');
    video.muted = true; video.playsInline = true;
    video.srcObject = new MediaStream([sourceTrack]);
    await video.play();
    const outCanvas = document.createElement('canvas');
    outCanvas.width = W; outCanvas.height = H;
    const octx = outCanvas.getContext('2d');
    outTrack = outCanvas.captureStream(30).getVideoTracks()[0];
    let handle;
    const tick = () => {
      if (!running) return;
      octx.drawImage(processFrame(video), 0, 0);
      handle = video.requestVideoFrameCallback(tick);
    };
    handle = video.requestVideoFrameCallback(tick);
    stopPump = () => { video.cancelVideoFrameCallback(handle); video.srcObject = null; };
  }

  // Call apps clone tracks and stop the original. Only release the real camera
  // once every copy we handed out has been stopped.
  let liveCopies = 0;
  function track(t) {
    liveCopies++;
    let released = false;
    const origStop = t.stop.bind(t), origClone = t.clone.bind(t);
    t.stop = () => {
      origStop();
      if (!released) { released = true; if (--liveCopies === 0) stop(); }
    };
    t.clone = () => track(origClone());
    return t;
  }
  track(outTrack);

  function stop() {
    if (!running) return;
    running = false;
    stopPump();
    sourceTrack.stop();
    window.removeEventListener('keydown', onKey, true);
    emit({ type: 'stopped' });
  }

  emit({ type: 'ready', width: W, height: H });
  emitState();

  return {
    track: outTrack,
    state,
    trigger,
    setEnabled,
    /** Save the empty room after delayMs, as soon as you are really out of view. */
    captureBackground: (delayMs = 5000) => { captureAt = performance.now() + delayMs; },
    stop,
  };
}
