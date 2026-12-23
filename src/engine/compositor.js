import { createFrameHistory } from './frameHistory.js';
import { createParticles } from './particles.js';
import { createRoomWatcher } from './roomWatcher.js';
import { drawSparkleEyes, drawCry, drawGloom, drawBolt, drawSpeedLines, drawImpactWord } from './anime.js';

// Shadow clones: solid copies standing beside you. Farther clones are smaller,
// slightly higher and darker (depth). Each lags a few frames so they don't move
// in perfect lockstep.
const CLONES = [
  { off: -0.52, scale: 0.8, lift: 0.05, delay: 9 },
  { off: 0.52, scale: 0.8, lift: 0.05, delay: 12 },
  { off: -0.27, scale: 0.92, lift: 0.02, delay: 3 },
  { off: 0.27, scale: 0.92, lift: 0.02, delay: 6 },
];
const POOF_SEC = 0.14;          // clones (dis)appear this long after the smoke starts
const CHIBI_SCALE = 1.75;       // how big the big head gets
const STALE_DIFF = 22;          // brightness difference (0-255) that counts as "this spot changed"
const STALE_SHARE = 0.22;       // this share of the room changed = the camera was moved
const DARK = 14;                // average brightness below this: camera starting up or covered

// Clean room pictures, kept for as long as the page is open. Call apps open the camera
// again when you join, and the picture must survive that.
const savedPlates = new Map();

function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return c;
}

function smooth(e0, e1, x) {
  const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0)));
  return t * t * (3 - 2 * t);
}

/**
 * Draws all effects in output-pixel space (W x H).
 *
 * Invisibility relies on a background "plate": a picture of the room without you.
 *  - Clean plate (you stepped out once): vanishing shows the plate for the WHOLE picture,
 *    so nothing of you can be left, not even your shadow on the wall. A clean plate is
 *    never painted on while you are in view.
 *  - No clean plate yet: best effort. The room is learned from pixels where you are not
 *    (tracked in `known`) and unseen parts are filled in from their surroundings.
 */
export function createCompositor(W, H, roomKey = '') {
  const out = makeCanvas(W, H);
  const ctx = out.getContext('2d');
  const person = makeCanvas(W, H), pctx = person.getContext('2d');
  const plate = makeCanvas(W, H), plctx = plate.getContext('2d');
  const known = makeCanvas(W, H), kctx = known.getContext('2d');
  const filled = makeCanvas(W, H), flctx = filled.getContext('2d');
  const tmp = makeCanvas(W, H), tctx = tmp.getContext('2d');
  const pending = makeCanvas(W, H), pdctx = pending.getContext('2d');
  // flames: a quarter-size feedback loop
  const aw = Math.max(2, W >> 2), ah = Math.max(2, H >> 2);
  let auraA = makeCanvas(aw, ah), auraB = makeCanvas(aw, ah);
  const auraTint = makeCanvas(aw, ah);
  // tiny copies used to notice that the camera was moved
  const SW = 64, SH = 36;
  const small = makeCanvas(SW, SH), smctx = small.getContext('2d', { willReadFrequently: true });

  // push-pull pyramid for filling unseen background
  const pyramid = [];
  // goes down to 1x1, otherwise a person-sized hole stays empty and you show through it
  for (let w = W, h = H; w > 1 || h > 1;) {
    w = Math.max(1, w >> 1); h = Math.max(1, h >> 1);
    pyramid.push(makeCanvas(w, h));
  }

  // masks (segmentation resolution)
  let personMask = null, eraseBase = null, eraseMask = null, bgMask = null, maskW = 0, maskH = 0, pmData = null, ebData = null;
  let blurTmp = null, prevConf = null;

  function blurSmall(c, px) {
    const b = blurTmp.getContext('2d');
    b.globalCompositeOperation = 'copy';
    b.filter = `blur(${px}px)`;
    b.drawImage(c, 0, 0);
    b.filter = 'none';
    const cc = c.getContext('2d');
    cc.globalCompositeOperation = 'copy';
    cc.drawImage(blurTmp, 0, 0);
    cc.globalCompositeOperation = 'source-over';
  }
  let hasMask = false, plateInit = false, plateClean = false, fillDirty = true, framesSinceFill = 99;
  const room = createRoomWatcher();
  let roomAction = null, hasPending = false, plateSmall = null, staleCount = 0, masksSeen = 0, wasAway = true;
  let time = 0, boltIn = 0, bolts = [];
  const body = { cx: W / 2, top: 0, coverage: 0 };

  const history = createFrameHistory(Math.max(...CLONES.map((c) => c.delay)) + 1, () => makeCanvas(W, H));
  const particles = createParticles(1400);
  const clones = { on: false, timer: 0, pop: 0 };
  // allocate everything now, not on the first clone/smoke (avoids a big first-use stutter)
  for (let i = 0; i < Math.max(...CLONES.map((c) => c.delay)) + 1; i++) history.push(() => {});
  particles.prewarm();

  /** Build person / erase / background masks from the float confidence mask. */
  function updateMasks(conf, mw, mh, hands = 0) {
    if (!personMask || personMask.width !== mw || personMask.height !== mh) {
      personMask = makeCanvas(mw, mh);
      eraseBase = makeCanvas(mw, mh);
      eraseMask = makeCanvas(mw, mh);
      bgMask = makeCanvas(mw, mh);
      blurTmp = makeCanvas(mw, mh);
      pmData = new ImageData(mw, mh);
      ebData = new ImageData(mw, mh);
      prevConf = new Float32Array(conf.length);
      prevConf.set(conf);
      maskW = mw; maskH = mh;
    }
    const p = pmData.data, e = ebData.data;
    let n = 0, sx = 0, minY = mh;
    for (let i = 0, j = 0; i < conf.length; i++, j += 4) {
      // temporal smoothing: kills edge flicker, still follows fast moves
      const c = (prevConf[i] = conf[i] * 0.6 + prevConf[i] * 0.4);
      p[j] = p[j + 1] = p[j + 2] = 255;
      p[j + 3] = smooth(0.35, 0.65, c) * 255;
      e[j] = e[j + 1] = e[j + 2] = 255;
      e[j + 3] = smooth(0.04, 0.18, c) * 255;   // generous: catches hair / edges
      if (c > 0.5) {
        n++;
        sx += i % mw;
        const y = (i / mw) | 0;
        if (y < minY) minY = y;
      }
    }
    personMask.getContext('2d').putImageData(pmData, 0, 0);
    eraseBase.getContext('2d').putImageData(ebData, 0, 0);
    blurSmall(personMask, 1);   // soft edges, done at low res (cheap)

    // dilate the erase mask (max-filter approximation: stamp it around a ring)
    const em = eraseMask.getContext('2d');
    em.globalCompositeOperation = 'copy';
    em.drawImage(eraseBase, 0, 0);
    em.globalCompositeOperation = 'lighter';
    const R = Math.max(3, Math.round(mw / 36));
    for (const r of [R / 2, R]) {
      for (let k = 0; k < 8; k++) {
        const a = (k / 8) * Math.PI * 2;
        em.drawImage(eraseBase, Math.round(Math.cos(a) * r), Math.round(Math.sin(a) * r));
      }
    }
    em.globalCompositeOperation = 'source-over';
    blurSmall(eraseMask, 1.5);

    // background = everything outside the dilated person
    const bg = bgMask.getContext('2d');
    bg.globalCompositeOperation = 'copy';
    bg.fillStyle = '#fff';
    bg.fillRect(0, 0, mw, mh);
    bg.globalCompositeOperation = 'destination-out';
    // a safety margin around you, and no half-transparent edges that could smear into the room
    const m = Math.round(R / 2);
    for (const [dx, dy] of [[0, 0], [m, 0], [-m, 0], [0, m], [0, -m]]) {
      bg.drawImage(eraseMask, dx, dy);
      bg.drawImage(eraseMask, dx, dy);
    }
    bg.globalCompositeOperation = 'source-over';

    body.coverage = n / conf.length;
    if (n > 0) {
      body.cx = (sx / n) * (W / mw);
      body.top = minY * (H / mh);
    }
    roomAction = room.update(body.coverage, hands) || roomAction;
    masksSeen++;
    hasMask = true;
  }

  /** Masked copy of src into dctx (W x H). */
  function cutout(dctx, src, mask, blur = 0) {
    dctx.save();
    dctx.globalCompositeOperation = 'copy';
    dctx.filter = blur ? `blur(${blur}px)` : 'none';
    dctx.drawImage(mask, 0, 0, W, H);
    dctx.filter = 'none';
    dctx.globalCompositeOperation = 'source-in';
    dctx.drawImage(src, 0, 0, W, H);
    dctx.restore();
  }

  /** Use `src` (a picture of the empty room) as the trusted background. */
  function usePlate(src) {
    plctx.globalCompositeOperation = 'copy';
    plctx.drawImage(src, 0, 0, W, H);
    plctx.globalCompositeOperation = 'source-over';
    kctx.fillStyle = '#fff';
    kctx.fillRect(0, 0, W, H);
    plateSmall = readSmall(plate);
    plateInit = plateClean = fillDirty = true;
    staleCount = 0;
  }

  function captureBackground(frame) {
    usePlate(frame);
    hasPending = false;
    const keep = makeCanvas(W, H);
    keep.getContext('2d').drawImage(plate, 0, 0);
    savedPlates.set(roomKey, keep);
  }

  function readSmall(src) {
    smctx.drawImage(src, 0, 0, SW, SH);
    return smctx.getImageData(0, 0, SW, SH).data;
  }

  /** Forget the clean room if the camera now points somewhere else. */
  function checkPlate(frame) {
    const live = readSmall(frame);
    const a = [], b = [];
    let sa = 0, sb = 0;
    for (let y = 0; y < SH; y++) {
      for (let x = 0; x < SW; x++) {
        const mi = (((y + 0.5) * maskH / SH) | 0) * maskW + (((x + 0.5) * maskW / SW) | 0);
        if (prevConf[mi] > 0.05) continue;
        const i = (y * SW + x) * 4;
        const l = (live[i] + live[i + 1] * 2 + live[i + 2]) / 4;
        const p = (plateSmall[i] + plateSmall[i + 1] * 2 + plateSmall[i + 2]) / 4;
        a.push(l); b.push(p); sa += l; sb += p;
      }
    }
    if (a.length < SW * SH * 0.12) return;       // you fill the picture: can't tell
    const gain = sa / Math.max(1, sb);           // ignore plain brighter / darker (auto exposure)
    const changed = a.filter((l, i) => Math.abs(l - b[i] * gain) > STALE_DIFF).length;
    staleCount = changed > a.length * STALE_SHARE ? staleCount + 1 : 0;
    if (staleCount < 4) return;
    plateClean = false;
    staleCount = 0;
    savedPlates.delete(roomKey);
    forgetRoom(frame);
  }

  function forgetRoom(frame) {
    kctx.clearRect(0, 0, W, H);
    plctx.drawImage(frame, 0, 0, W, H);
    fillDirty = true;
  }

  function isDark(frame) {
    const d = readSmall(frame);
    let sum = 0;
    for (let i = 0; i < d.length; i += 4) sum += d[i] + d[i + 1] + d[i + 2];
    return sum / (3 * SW * SH) < DARK;
  }

  const saved = savedPlates.get(roomKey);
  if (saved) usePlate(saved);

  /** Fill parts of the plate never seen by pulling colour in from known neighbours. */
  function rebuildFill() {
    if (plateClean) {
      flctx.globalCompositeOperation = 'copy';
      flctx.drawImage(plate, 0, 0);
      fillDirty = false;
      return;
    }
    cutout(flctx, plate, known);
    let prev = filled;
    for (const lvl of pyramid) {           // pull: downsample (alpha-weighted average)
      const c = lvl.getContext('2d');
      c.globalCompositeOperation = 'copy';
      c.drawImage(prev, 0, 0, lvl.width, lvl.height);
      prev = lvl;
    }
    // make the coarsest colour fully opaque, so everything filled from it is opaque too
    const top = pyramid[pyramid.length - 1], tc = top.getContext('2d');
    tc.globalCompositeOperation = 'source-over';
    for (let i = 0; i < 6; i++) tc.drawImage(top, 0, 0);
    for (let i = pyramid.length - 1; i >= 0; i--) {  // push: fill holes from coarser level
      const dst = i === 0 ? filled : pyramid[i - 1];
      const c = dst.getContext('2d');
      c.globalCompositeOperation = 'destination-over';
      c.drawImage(pyramid[i], 0, 0, dst.width, dst.height);
      c.globalCompositeOperation = 'source-over';
    }
    fillDirty = false;
    framesSinceFill = 0;
  }

  /** Paint the background over the live person (amount 0..1). */
  function eraseLivePerson(amount) {
    if (!hasMask || amount <= 0) return;
    if (fillDirty || (!plateClean && framesSinceFill > 5)) rebuildFill();
    cutout(tctx, filled, eraseMask);
    ctx.save();
    ctx.globalAlpha = amount;
    ctx.drawImage(tmp, 0, 0);
    ctx.restore();
  }

  /** Where each clone stands (for smoke puffs). */
  function cloneSpots() {
    return CLONES.map((c) => ({
      x: body.cx + c.off * W,
      y: body.top + (H - body.top) * 0.45 - c.lift * H,
      scale: c.scale,
    }));
  }

  /** Ninja smoke over your body (hides the moment you vanish or come back). */
  function poof() {
    const h = H - body.top;
    for (const q of [0.15, 0.45, 0.8]) particles.smoke(body.cx, body.top + h * q, 26, W * 0.28);
  }

  function setClones(on) {
    if (on === clones.on) return;
    clones.on = on;
    clones.timer = POOF_SEC;
    for (const s of cloneSpots()) {
      particles.smoke(s.x, s.y, 30, 120 * s.scale);
      particles.smoke(s.x, s.y + H * 0.25, 14, 140 * s.scale);
    }
  }

  const clonesVisible = () => (clones.on ? clones.timer <= 0 : clones.timer > 0);

  function drawClones(vis) {
    for (const c of CLONES) {
      const src = history.get(c.delay);
      if (!src) continue;
      const s = c.scale * (1 + 0.08 * clones.pop);
      ctx.save();
      ctx.globalAlpha = vis;
      // scale about the person's feet (bottom of frame), then slide sideways
      ctx.translate(body.cx + c.off * W, H - c.lift * H);
      ctx.scale(s, s);
      ctx.translate(-body.cx, -H);
      ctx.drawImage(src, 0, 0);
      ctx.restore();
    }
  }

  /** Big-head version of the face position. */
  function chibiFace(f, k) {
    const cx = f.x - Math.sin(f.angle) * f.d * 1.75, cy = f.y + Math.cos(f.angle) * f.d * 1.75; // chin
    const room = Math.max(1.25, Math.min(CHIBI_SCALE, cy / (f.d * 3.3)));  // keep the hair in the picture
    const s = 1 + (room - 1) * k;
    return { cx, cy, s, face: { x: cx + (f.x - cx) * s, y: cy + (f.y - cy) * s, d: f.d * s, angle: f.angle } };
  }

  /** Enlarge the head inside the person cutout. */
  function growHead(f, k) {
    const c = chibiFace(f, k);
    tctx.save();
    tctx.globalCompositeOperation = 'copy';
    tctx.drawImage(person, 0, 0);
    tctx.globalCompositeOperation = 'destination-in';
    tctx.translate(f.x, f.y);
    tctx.rotate(f.angle);
    tctx.scale(f.d * 1.75, f.d * 2.1);
    const g = tctx.createRadialGradient(0, 0, 0, 0, 0, 1);
    g.addColorStop(0.84, '#fff');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    tctx.fillStyle = g;
    tctx.fillRect(-20, -20, 40, 40);
    tctx.restore();
    pctx.save();
    pctx.globalCompositeOperation = 'source-over';
    pctx.translate(c.cx, c.cy);
    pctx.scale(c.s, c.s);
    pctx.translate(-c.cx, -c.cy);
    pctx.drawImage(tmp, 0, 0);
    pctx.restore();
  }

  function drawAura(k, dt) {
    const b = auraB.getContext('2d');
    const rise = dt * 30;
    b.globalCompositeOperation = 'copy';
    const sx = 1 + 0.012 * rise;
    const cx = (body.cx / W) * aw;
    b.drawImage(auraA, cx - cx * sx + Math.sin(time * 9) * 0.6, -2.4 * rise, aw * sx, ah * 1.012);
    b.globalCompositeOperation = 'destination-out';
    b.fillStyle = `rgba(0,0,0,${Math.min(0.9, 0.11 * rise)})`;
    b.fillRect(0, 0, aw, ah);
    b.globalCompositeOperation = 'source-over';
    b.drawImage(personMask, (Math.random() - 0.5) * 3, -1 - Math.random() * 2, aw, ah);
    [auraA, auraB] = [auraB, auraA];

    const t = auraTint.getContext('2d');
    t.globalCompositeOperation = 'copy';
    t.drawImage(auraA, 0, 0);
    t.globalCompositeOperation = 'source-in';
    const g = t.createLinearGradient(0, 0, 0, ah);
    g.addColorStop(0, '#5a3cff');
    g.addColorStop(0.45, '#ff2fb0');
    g.addColorStop(1, '#ff7ad9');
    t.fillStyle = g;
    t.fillRect(0, 0, aw, ah);

    ctx.save();
    ctx.fillStyle = `rgba(8,0,34,${0.5 * k})`;
    ctx.fillRect(0, 0, W, H);
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = k;
    ctx.drawImage(auraTint, 0, 0, W, H);
    boltIn -= dt;
    if (boltIn <= 0) {
      boltIn = 0.09;
      const h = H - body.top;
      bolts = [-1, 1].map((s) => [
        body.cx + s * W * (0.1 + Math.random() * 0.1), body.top + h * Math.random() * 0.7,
        body.cx + s * W * (0.24 + Math.random() * 0.2), body.top + h * (Math.random() * 0.9 - 0.2),
      ]);
    }
    for (const l of bolts) drawBolt(ctx, ...l, Math.max(1.2, W / 420));
    ctx.restore();
  }

  function drawImpact(hit) {
    const DUR = 1.25;
    const punch = Math.max(0, 1 - hit.t / 0.45);
    if (punch > 0) {                              // camera punch: zoom + shake
      const s = 1 + 0.2 * punch * punch;
      tctx.globalCompositeOperation = 'copy';
      tctx.drawImage(out, 0, 0);
      tctx.globalCompositeOperation = 'source-over';
      ctx.save();
      ctx.translate(hit.x + (Math.random() - 0.5) * 16 * punch, hit.y + (Math.random() - 0.5) * 16 * punch);
      ctx.scale(s, s);
      ctx.translate(-hit.x, -hit.y);
      ctx.drawImage(tmp, 0, 0);
      ctx.restore();
    }
    if (hit.t < 0.07) {                           // one inverted manga frame
      ctx.save();
      ctx.globalCompositeOperation = 'difference';
      ctx.fillStyle = '#fff';
      ctx.fillRect(0, 0, W, H);
      ctx.restore();
    }
    const lines = Math.min(1, Math.max(0, (DUR - hit.t) / 0.5));
    drawSpeedLines(ctx, hit.x, hit.y, W, H, lines * 0.9);
    drawSpeedLines(ctx, hit.x, hit.y, W, H, lines * 0.55, '#16102b');
    const size = H * 0.2;
    const wx = Math.min(W - size * 1.7, Math.max(size * 1.7, hit.x < W / 2 ? hit.x + W * 0.24 : hit.x - W * 0.24));
    const wy = Math.min(H - size, Math.max(size * 1.1, hit.y - H * 0.16));
    drawImpactWord(ctx, hit.word, wx, wy, size, hit.t, DUR);
  }

  /**
   * frame: canvas with the current camera frame (W x H)
   * fx: { vanish, eyes, cry, chibi, aura: 0..1, face: {x,y,d,angle}|null, impact: {t,word,x,y}|null }
   */
  function render(frame, fx, dt, maskFresh) {
    time += dt;
    if (!plateInit) {                       // first frame: a starting guess, not trusted
      plctx.drawImage(frame, 0, 0, W, H);
      plateInit = true;
    }
    if (roomAction && isDark(frame)) hasPending = false;   // a black picture is not the room
    else if (roomAction === 'capture') captureBackground(frame);
    else if (roomAction === 'refresh') {
      if (hasPending) captureBackground(pending);
      pdctx.drawImage(frame, 0, 0, W, H);
      hasPending = true;
    }
    roomAction = null;

    const live = 1 - fx.vanish;             // everything on you fades out with you
    const face = fx.face;
    const chibi = face ? fx.chibi * live : 0, aura = fx.aura * live;
    const face2 = chibi > 0 ? chibiFace(face, chibi).face : face;
    const eyes = face ? fx.eyes * live : 0, cry = fx.cry * live;

    if (hasMask && maskFresh) {
      if (!plateClean) {
        // You just appeared: whatever was learned before (blank start-up frames) is worthless.
        if (body.coverage < 0.01) wasAway = true;
        else if (wasAway && body.coverage > 0.05) { wasAway = false; forgetRoom(frame); }
        // learn the background wherever the person is NOT
        cutout(tctx, frame, bgMask);
        plctx.save();
        plctx.globalAlpha = 0.6;
        plctx.drawImage(tmp, 0, 0);
        plctx.restore();
        kctx.drawImage(bgMask, 0, 0, W, H);
      } else if (fx.vanish === 0 && masksSeen % 10 === 0) {
        checkPlate(frame);
      }
      cutout(pctx, frame, personMask);
      if (chibi > 0) growHead(face, chibi);
      if (clones.on && eyes > 0) drawSparkleEyes(pctx, face2, time, eyes);
      if (clones.on && cry > 0 && face) drawCry(pctx, face2, time, cry, H);
      framesSinceFill++;
    }

    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1;
    ctx.filter = 'none';
    ctx.drawImage(frame, 0, 0, W, H);

    // ---- behind you: power aura, then shadow clones ----
    if (hasMask && aura > 0) drawAura(aura, dt);

    clones.timer = Math.max(0, clones.timer - dt);
    if (clones.on && clones.timer <= 0) clones.pop = Math.max(0, clones.pop - dt * 4);
    else clones.pop = 1;
    if (hasMask && (clonesVisible() || clones.on)) {
      history.push((c) => {
        const cc = c.getContext('2d');
        cc.globalCompositeOperation = 'copy';
        cc.drawImage(person, 0, 0);
        // clones a touch darker than the real you (cheaper than a filter per clone)
        cc.globalCompositeOperation = 'source-atop';
        cc.fillStyle = 'rgba(0,0,0,0.12)';
        cc.fillRect(0, 0, W, H);
      });
    }
    const showClones = hasMask && clonesVisible();
    if (showClones) drawClones(live);

    // ---- you ----
    if (hasMask && live > 0 && (showClones || aura > 0 || chibi > 0)) {
      ctx.save();
      ctx.globalAlpha = live;
      ctx.drawImage(person, 0, 0);
      ctx.restore();
    }
    if (cry > 0) {
      drawGloom(ctx, face2, time, cry, W, H);
      if (face) drawCry(ctx, face2, time, cry, H);
    }
    if (eyes > 0) drawSparkleEyes(ctx, face2, time, eyes);

    // ---- vanish (full invisibility) ----
    if (fx.vanish > 0) {
      if (plateClean) {
        ctx.save();
        ctx.globalAlpha = fx.vanish;
        ctx.drawImage(plate, 0, 0);         // the whole picture: no outline, no shadow, no leftovers
        ctx.restore();
      } else {
        eraseLivePerson(fx.vanish);
      }
    }

    if (fx.impact) drawImpact(fx.impact);

    particles.step(dt);
    particles.draw(ctx);
  }

  return {
    canvas: out, W, H, body,
    updateMasks, render, captureBackground, setClones, poof, particles,
    looksEmpty: () => room.looksEmpty(),
    get clonesActive() { return clones.on || clones.timer > 0; },
    get plateClean() { return plateClean; },
  };
}
