// Draws the Chrome Web Store pictures and icons. The effects come from the real compositor;
// only the person and the room are illustrated, so no real person's photo is used.
//   ?shot=icon&size=128 | clones | vanish | faces | power | controls | promo | marquee
import { createCompositor } from '../../src/engine/compositor.js';

const q = new URLSearchParams(location.search);
const INK = '#041014', ACCENT = '#7df9ff', BG = '#0d0f14', SKIN = '#f2b48c', SKIN_DARK = '#d98f66';
const FONT = '"Segoe UI", system-ui, sans-serif';

function canvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return [c, c.getContext('2d')];
}

/** A hand seen from the palm side, about 100 units tall, centred on 0,0. up = raised fingers (thumb first). */
function hand(g, x, y, s, up, fill, line, angle = 0) {
  g.save();
  g.translate(x, y); g.rotate(angle); g.scale(s, s);
  g.lineCap = 'round'; g.lineJoin = 'round';
  const fingers = [[-20, -2, -26, -34], [-7, -6, -8, -46], [7, -6, 9, -43], [20, -1, 26, -30]];
  const paths = new Path2D();
  fingers.forEach(([x1, y1, x2, y2], i) => {
    paths.moveTo(x1, y1);
    if (up[i + 1]) paths.lineTo(x2, y2); else paths.lineTo(x1, y1 - 4);
  });
  const thumb = new Path2D();
  thumb.moveTo(-18, 24);
  if (up[0]) thumb.lineTo(-42, 2); else thumb.lineTo(-4, 14);
  const palm = new Path2D();
  palm.roundRect(-27, -8, 54, 52, 18);
  if (line) {
    g.strokeStyle = line; g.lineWidth = 18; g.stroke(paths); g.stroke(thumb);
    g.lineWidth = 5; g.stroke(palm);
  }
  g.strokeStyle = fill; g.fillStyle = fill; g.lineWidth = 13;
  g.stroke(paths); g.fill(palm);
  if (!up[0] && line) { g.strokeStyle = line; g.lineWidth = 17; g.stroke(thumb); g.strokeStyle = fill; g.lineWidth = 13; }
  g.stroke(thumb);
  g.restore();
}

/** Icon: a raised palm breaking up into sparks on one side. */
function icon(size, pad) {
  const [c, g] = canvas(size, size);
  const s = size - pad * 2;
  g.translate(pad, pad); g.scale(s / 100, s / 100);
  g.fillStyle = BG;
  g.beginPath(); g.roundRect(0, 0, 100, 100, 22); g.fill();
  const small = size <= 32;
  hand(g, small ? 53 : 49, small ? 53 : 54, small ? 0.92 : 0.82, [1, 1, 1, 1, 1], ACCENT);
  if (!small) {
    g.fillStyle = BG;
    for (const [x, y, r] of [[70, 74, 5], [66, 62, 3.6], [73, 58, 3], [61, 80, 4], [66, 88, 3]]) g.fillRect(x - r, y - r, r * 2, r * 2);
    g.fillStyle = ACCENT;
    for (const [x, y, r] of [[79, 70, 3.4], [86, 61, 2.4], [80, 82, 2.6], [89, 75, 1.8], [84, 50, 1.6]]) g.fillRect(x - r, y - r, r * 2, r * 2);
  }
  return c;
}

function room(g, W, H) {
  g.fillStyle = '#d9cdbb'; g.fillRect(0, 0, W, H);
  const u = H / 800;
  g.save(); g.scale(u, u);
  const w = W / u;
  // window with evening sky
  g.fillStyle = '#f7f1e6'; g.fillRect(70, 90, 300, 360);
  const sky = g.createLinearGradient(0, 100, 0, 440);
  sky.addColorStop(0, '#4b6cb7'); sky.addColorStop(1, '#f5b58a');
  g.fillStyle = sky; g.fillRect(86, 106, 268, 328);
  g.fillStyle = '#f7f1e6'; g.fillRect(213, 106, 14, 328); g.fillRect(86, 262, 268, 14);
  // shelf
  g.fillStyle = '#8a5a3b'; g.fillRect(w - 380, 250, 300, 16); g.fillRect(w - 380, 420, 300, 16);
  let x = w - 366;
  for (const [bw, bh, col] of [[24, 96, '#b8443c'], [30, 112, '#2f5d62'], [20, 88, '#e0a33a'], [28, 104, '#44507a'], [22, 92, '#7a3e65']]) {
    g.fillStyle = col; g.fillRect(x, 250 - bh, bw, bh); x += bw + 3;
  }
  g.fillStyle = '#c46a3f'; g.beginPath(); g.moveTo(w - 176, 200); g.lineTo(w - 104, 200); g.lineTo(w - 114, 250); g.lineTo(w - 166, 250); g.fill();
  g.strokeStyle = '#3f7d4f'; g.lineWidth = 13; g.lineCap = 'round';
  for (const [dx, dy] of [[-42, -62], [-16, -92], [16, -90], [44, -58]]) { g.beginPath(); g.moveTo(w - 140, 200); g.quadraticCurveTo(w - 140 + dx * 0.3, 200 + dy * 0.7, w - 140 + dx, 200 + dy); g.stroke(); }
  g.fillStyle = '#44507a'; g.fillRect(w - 350, 340, 90, 80);
  g.fillStyle = '#e0a33a'; g.beginPath(); g.arc(w - 210, 380, 40, 0, 7); g.fill();
  g.restore();
}

/** Illustrated person. Returns the face position the effects need. up = raised fingers, or null for no hand. */
function person(g, W, H, cx, s, up, handAngle = 0) {
  g.save();
  g.translate(cx, H); g.scale(s, s);
  g.lineJoin = 'round'; g.lineCap = 'round';
  // hair behind, neck, hoodie
  g.fillStyle = '#2b2233';
  g.beginPath(); g.ellipse(0, -395, 118, 130, 0, 0, 7); g.fill();
  g.fillStyle = SKIN_DARK; g.fillRect(-32, -310, 64, 80);
  g.fillStyle = '#e2583e';
  g.beginPath(); g.moveTo(-190, 0); g.quadraticCurveTo(-196, -200, -84, -232); g.quadraticCurveTo(0, -180, 84, -232); g.quadraticCurveTo(196, -200, 190, 0); g.fill();
  g.strokeStyle = '#b8402a'; g.lineWidth = 12;
  g.beginPath(); g.moveTo(-84, -230); g.quadraticCurveTo(0, -160, 84, -230); g.stroke();
  g.strokeStyle = '#fff1e0'; g.lineWidth = 6;
  g.beginPath(); g.moveTo(-26, -188); g.lineTo(-30, -110); g.moveTo(26, -188); g.lineTo(30, -118); g.stroke();
  // face
  g.fillStyle = SKIN;
  g.beginPath(); g.ellipse(-94, -372, 15, 24, 0, 0, 7); g.ellipse(94, -372, 15, 24, 0, 0, 7); g.fill();
  g.beginPath(); g.moveTo(-92, -420); g.bezierCurveTo(-96, -310, -46, -268, 0, -266); g.bezierCurveTo(46, -268, 96, -310, 92, -420); g.closePath(); g.fill();
  g.beginPath(); g.ellipse(0, -418, 92, 70, 0, 0, 7); g.fill();
  // fringe
  g.fillStyle = '#2b2233';
  g.beginPath(); g.moveTo(-108, -390); g.quadraticCurveTo(-122, -532, 4, -528); g.quadraticCurveTo(122, -530, 108, -390);
  g.lineTo(86, -430); g.lineTo(58, -404); g.lineTo(34, -440); g.lineTo(2, -406); g.lineTo(-30, -442); g.lineTo(-58, -404); g.lineTo(-84, -432); g.fill();
  // eyes, brows, smile
  for (const e of [-38, 38]) {
    g.fillStyle = '#fff'; g.beginPath(); g.ellipse(e, -366, 17, 15, 0, 0, 7); g.fill();
    g.fillStyle = '#3a2418'; g.beginPath(); g.arc(e, -366, 11, 0, 7); g.fill();
    g.fillStyle = '#fff'; g.beginPath(); g.arc(e + 4, -371, 3.5, 0, 7); g.fill();
  }
  g.strokeStyle = SKIN_DARK; g.lineWidth = 5;
  g.beginPath(); g.moveTo(0, -350); g.lineTo(-5, -334); g.lineTo(3, -332); g.stroke();
  g.fillStyle = '#8c2f2a'; g.beginPath(); g.moveTo(-25, -314); g.quadraticCurveTo(0, -306, 25, -314); g.quadraticCurveTo(0, -278, -25, -314); g.fill();
  // raised arm and hand
  if (up) {
    g.strokeStyle = '#b8402a'; g.lineWidth = 82; g.beginPath(); g.moveTo(152, -40); g.lineTo(196, -166); g.stroke();
    g.strokeStyle = '#e2583e'; g.lineWidth = 74; g.beginPath(); g.moveTo(152, -40); g.lineTo(196, -166); g.stroke();
    g.strokeStyle = SKIN; g.lineWidth = 42; g.beginPath(); g.moveTo(200, -196); g.lineTo(206, -226); g.stroke();
    hand(g, 208, -274, 1.35, up, SKIN, SKIN_DARK, handAngle);
  }
  g.restore();
  return { x: cx, y: H - 366 * s, d: 76 * s, angle: 0 };
}

/** One camera picture with the real effects applied. */
function scene(W, H, { cx = W / 2, s = H / 720, up = null, angle = 0, fx = {}, clones = false, impact = null, stars = 0, frames = 45 }) {
  const comp = createCompositor(W, H, 'art' + Math.random());
  const [empty, eg] = canvas(W, H);
  room(eg, W, H);
  comp.render(empty, { vanish: 0, eyes: 0, cry: 0, aura: 0, chibi: 0, face: null }, 0.03, false);
  comp.captureBackground(empty);

  const [layer, lg] = canvas(W, H);
  const face = person(lg, W, H, cx, s, up, angle);
  const [frame, fg] = canvas(W, H);
  fg.drawImage(empty, 0, 0);
  fg.save(); fg.shadowColor = 'rgba(40,20,10,0.35)'; fg.shadowBlur = 24; fg.shadowOffsetX = 30; fg.shadowOffsetY = 14; fg.drawImage(layer, 0, 0); fg.restore();

  const mw = 512, mh = Math.round(512 * H / W);
  const [mask, mg] = canvas(mw, mh);
  mg.drawImage(layer, 0, 0, mw, mh);
  const px = mg.getImageData(0, 0, mw, mh).data;
  const conf = Float32Array.from({ length: mw * mh }, (_, i) => px[i * 4 + 3] / 255);

  if (clones) comp.setClones(true);
  const all = { vanish: 0, eyes: 0, cry: 0, aura: 0, chibi: 0, ...fx, face };
  for (let i = 0; i < frames; i++) {
    comp.updateMasks(conf, mw, mh, up ? 1 : 0);
    if (stars && i % 5 === 0) comp.particles.stars(face.x, face.y, 1, face.d * 2.4);
    if (all.vanish && i === 1) comp.poof();
    if (impact) all.impact = { ...impact, t: 0.12 + 0.12 * i / frames };
    comp.render(frame, all, 1 / 30, true);
  }
  return comp.canvas;
}

function caption(g, W, H, title, sub) {
  const h = 150;
  g.fillStyle = BG; g.fillRect(0, H - h, W, h);
  g.fillStyle = '#e8ebf2'; g.font = `700 46px ${FONT}`; g.textBaseline = 'alphabetic';
  g.fillText(title, 48, H - h + 68);
  g.fillStyle = '#aab3c5'; g.font = `400 26px ${FONT}`;
  g.fillText(sub, 48, H - h + 112);
  return h;
}

const PALM = [1, 1, 1, 1, 1], PEACE = [0, 1, 1, 0, 0], POINT = [0, 1, 0, 0, 0], ILY = [1, 1, 0, 0, 1], FIST = [0, 0, 0, 0, 0];

function tag(g, x, y, text) {
  g.font = `600 24px ${FONT}`;
  const w = g.measureText(text).width + 32;
  g.fillStyle = 'rgba(13,15,20,0.86)'; g.beginPath(); g.roundRect(x, y, w, 44, 8); g.fill();
  g.fillStyle = '#e8ebf2'; g.textBaseline = 'middle'; g.fillText(text, x + 16, y + 23);
}

const shots = {
  icon() { const n = +q.get('size') || 128; return icon(n, n === 128 ? 16 : 0); },

  clones() {
    const [c, g] = canvas(1280, 800);
    const h = caption(g, 1280, 800, 'Hold up a peace sign. Get shadow clones.', 'Your hand signs turn into live effects on your own camera.');
    g.drawImage(scene(1280, 800 - h, { up: PEACE, clones: true, s: 0.98 }), 0, 0);
    return c;
  },

  vanish() {
    const [c, g] = canvas(1280, 800);
    const h = caption(g, 1280, 800, 'Show your palm and vanish.', 'Step out of view once so it can learn your empty room. Then you, and your shadow, disappear.');
    const o = { cx: 320, s: 0.98, up: PALM };
    g.drawImage(scene(638, 800 - h, { ...o, cx: 290 }), 0, 0);
    g.drawImage(scene(638, 800 - h, { ...o, cx: 290, fx: { vanish: 1 }, frames: 34 }), 642, 0);
    g.fillStyle = BG; g.fillRect(638, 0, 4, 800 - h);
    tag(g, 24, 24, 'Before'); tag(g, 666, 24, 'After');
    return c;
  },

  faces() {
    const [c, g] = canvas(1280, 800);
    const h = caption(g, 1280, 800, 'Say it with your face, only bigger.', 'Thumbs up for Sparkle Eyes. Thumbs down for Waterfall Tears.');
    g.drawImage(scene(638, 800 - h, { s: 1.12, fx: { eyes: 1 }, stars: 1 }), 0, 0);
    g.drawImage(scene(638, 800 - h, { s: 1.12, fx: { cry: 1 } }), 642, 0);
    g.fillStyle = BG; g.fillRect(638, 0, 4, 800 - h);
    tag(g, 24, 24, 'Sparkle Eyes'); tag(g, 666, 24, 'Waterfall Tears');
    return c;
  },

  power() {
    const [c, g] = canvas(1280, 800);
    const h = caption(g, 1280, 800, 'Power aura, giant head, comic punch.', 'Seven effects. Repeat a sign to switch it off, or combine them.');
    const H = 800 - h, W = 424;
    const list = [
      ['Power Aura', { up: POINT, fx: { aura: 1 } }],
      ['Chibi Head', { up: ILY, fx: { chibi: 1 } }],
      ['Impact Punch', { up: FIST, impact: { x: 300, y: 400, word: 'BAM!' }, frames: 12 }],
    ];
    list.forEach(([name, o], i) => {
      g.drawImage(scene(W, H, { cx: 180, s: 0.86, ...o }), i * (W + 4), 0);
      tag(g, i * (W + 4) + 20, 24, name);
    });
    g.fillStyle = BG; g.fillRect(W, 0, 4, H); g.fillRect(W * 2 + 4, 0, 4, H);
    return c;
  },

  /** Background for the popup screenshot, which is pasted on the right. */
  controls() {
    const [c, g] = canvas(1280, 800);
    const h = caption(g, 1280, 800, 'Switch it all from the toolbar.', 'Everything runs on your own device. No account, no uploads.');
    g.drawImage(scene(1280, 800 - h, { cx: 430, s: 0.98, fx: { eyes: 1 }, stars: 1 }), 0, 0);
    return c;
  },

  promo() { return banner(440, 280, 0.42, 30, 46); },
  marquee() { return banner(1400, 560, 0.84, 84, 92); },
};

function banner(W, H, s, size, pad) {
  const [c, g] = canvas(W, H);
  g.drawImage(scene(W, H, { cx: W * 0.5, s, up: PEACE, clones: true }), 0, 0);
  const barH = Math.round(size * 1.75);
  g.fillStyle = BG; g.fillRect(0, H - barH, W, barH);
  g.drawImage(icon(barH, 0), W / 2 - size * 3.3, H - barH, barH, barH);
  g.fillStyle = '#e8ebf2'; g.font = `700 ${size}px ${FONT}`; g.textBaseline = 'middle';
  g.fillText('Gesture FX', W / 2 - size * 1.4, H - barH / 2);
  return c;
}

document.body.appendChild(shots[q.get('shot') || 'clones']());
document.title = 'done';
