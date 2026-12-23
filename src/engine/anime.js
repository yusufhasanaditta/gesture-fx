/**
 * Anime / manga style drawings. All original shapes, drawn with plain canvas calls.
 *
 * face = { x, y, d, angle } in output pixels
 *   x,y = point between the eyes, d = distance between the eyes
 * k = 0..1 how far the effect has popped in, t = seconds
 */
const TAU = Math.PI * 2;

/** Little overshoot so things "pop" in. */
export function popScale(k) {
  if (k <= 0) return 0;
  if (k >= 1) return 1;
  return 1 + 2.7 * (k - 1) ** 3 + 1.7 * (k - 1) ** 2;
}

/** Run draw() in face space: origin between the eyes, 1 unit = eye distance, tilted with the head. */
function inFace(ctx, f, draw) {
  ctx.save();
  ctx.translate(f.x, f.y);
  ctx.rotate(f.angle);
  ctx.scale(f.d, f.d);
  draw();
  ctx.restore();
}

function ellipse(ctx, x, y, rx, ry, fill) {
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.ellipse(x, y, Math.max(0.001, rx), Math.max(0.001, ry), 0, 0, TAU);
  ctx.fill();
}

export function starPath(ctx, x, y, r, rot = 0) {
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = rot + (i / 8) * TAU, q = i % 2 ? r * 0.28 : r;
    ctx.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q);
  }
  ctx.closePath();
}

function blush(ctx, k) {
  for (const s of [-1, 1]) {
    ctx.globalAlpha = 0.5 * k;
    ellipse(ctx, s * 0.72, 0.62, 0.3, 0.15, '#ff5c8a');
    ctx.globalAlpha = 0.85 * k;
    ctx.strokeStyle = '#e0245e';
    ctx.lineWidth = 0.03;
    ctx.lineCap = 'round';
    ctx.beginPath();
    for (const o of [-0.12, 0, 0.12]) {
      ctx.moveTo(s * 0.72 + o + 0.03, 0.55);
      ctx.lineTo(s * 0.72 + o - 0.03, 0.69);
    }
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
}

/** Huge glittery eyes that blink, plus blush. */
export function drawSparkleEyes(ctx, f, t, k) {
  const s = popScale(k);
  if (s <= 0) return;
  const b = t % 3.4;
  const open = b < 0.16 ? Math.abs(b - 0.08) / 0.08 : 1;
  inFace(ctx, f, () => {
    blush(ctx, k);
    for (const side of [-1, 1]) {
      ctx.save();
      ctx.translate(side * 0.52, 0.03);
      ctx.scale(s, s);
      const rx = 0.42, ry = 0.52 * Math.max(0.06, open);
      ctx.save();
      ellipse(ctx, 0, 0, rx, ry, '#ffffff');
      ctx.clip();
      const g = ctx.createLinearGradient(0, -0.45, 0, 0.45);
      g.addColorStop(0, '#2a0f63');
      g.addColorStop(0.55, '#8a3ffc');
      g.addColorStop(1, '#ff9be8');
      ellipse(ctx, 0, 0.04, 0.33, 0.43, g);
      ellipse(ctx, 0, 0.02, 0.15, 0.21, '#14062e');
      const wob = Math.sin(t * 7) * 0.012;
      ellipse(ctx, -0.12 + wob, -0.17, 0.12, 0.15, '#fff');
      ellipse(ctx, 0.13 - wob, 0.2, 0.065, 0.08, '#fff');
      ctx.fillStyle = '#fff';
      starPath(ctx, 0.12, -0.06, 0.12 + Math.sin(t * 5 + side) * 0.025, t * 0.8);
      ctx.fill();
      ctx.restore();
      // thick upper lash with flicks, thin lower line
      ctx.strokeStyle = '#1b0d2b';
      ctx.lineCap = 'round';
      ctx.lineWidth = 0.085;
      ctx.beginPath();
      ctx.ellipse(0, 0, rx, ry, 0, Math.PI * 1.04, Math.PI * 1.96);
      ctx.stroke();
      ctx.lineWidth = 0.05;
      ctx.beginPath();
      for (const [px, py, qx, qy] of [[0.38, -0.2, 0.54, -0.32], [0.41, -0.06, 0.58, -0.12]]) {
        ctx.moveTo(side * px, py * open);
        ctx.lineTo(side * qx, qy * open);
      }
      ctx.stroke();
      ctx.lineWidth = 0.025;
      ctx.beginPath();
      ctx.ellipse(0, 0, rx, ry, 0, Math.PI * 0.15, Math.PI * 0.85);
      ctx.stroke();
      ctx.restore();
    }
  });
}

/** Squeezed-shut eyes and two waterfalls of tears. H = picture height. */
export function drawCry(ctx, f, t, k, H) {
  const s = popScale(k);
  if (s <= 0) return;
  inFace(ctx, f, () => {
    blush(ctx, k);
    const bottom = Math.max(1.5, (H - f.y) / f.d) * k + 0.3;
    for (const side of [-1, 1]) {
      const x = side * 0.55;
      // stream: wavy edges that widen downwards
      ctx.beginPath();
      const steps = 14;
      for (let i = 0; i <= steps; i++) {
        const y = 0.12 + (bottom * i) / steps;
        ctx.lineTo(x - 0.17 - 0.1 * (i / steps) + Math.sin(y * 7 - t * 16) * 0.03, y);
      }
      for (let i = steps; i >= 0; i--) {
        const y = 0.12 + (bottom * i) / steps;
        ctx.lineTo(x + 0.17 + 0.1 * (i / steps) + Math.sin(y * 7 - t * 16 + 1.5) * 0.03, y);
      }
      ctx.closePath();
      ctx.globalAlpha = 0.8;
      ctx.fillStyle = '#62c8ff';
      ctx.fill();
      ctx.globalAlpha = 1;
      ctx.strokeStyle = '#1f7fd1';
      ctx.lineWidth = 0.03;
      ctx.stroke();
      // running highlights
      ctx.strokeStyle = 'rgba(255,255,255,0.9)';
      ctx.lineWidth = 0.05;
      ctx.lineCap = 'round';
      ctx.setLineDash([0.3, 0.4]);
      ctx.lineDashOffset = -t * 4;
      ctx.beginPath();
      ctx.moveTo(x - 0.06, 0.25);
      ctx.lineTo(x - 0.06, bottom);
      ctx.moveTo(x + 0.08, 0.4);
      ctx.lineTo(x + 0.08, bottom);
      ctx.stroke();
      ctx.setLineDash([]);
      // shut eyes: bold white-edged ">" "<"
      ctx.save();
      ctx.translate(side * 0.52, 0.02);
      ctx.scale(-side * s, s);
      ctx.lineJoin = 'round';
      for (const [w, c] of [[0.26, '#fff'], [0.13, '#1b0d2b']]) {
        ctx.strokeStyle = c;
        ctx.lineWidth = w;
        ctx.beginPath();
        ctx.moveTo(-0.27, -0.24);
        ctx.lineTo(0.24, 0);
        ctx.lineTo(-0.27, 0.24);
        ctx.stroke();
      }
      ctx.restore();
    }
  });
}

/** Sad blue mood: gloom lines from the top and a private rain cloud over the head. */
export function drawGloom(ctx, f, t, k, W, H) {
  ctx.save();
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, `rgba(22,20,84,${0.72 * k})`);
  g.addColorStop(1, `rgba(40,60,130,${0.15 * k})`);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = `rgba(12,8,50,${0.55 * k})`;
  ctx.lineWidth = Math.max(1, W / 320);
  ctx.beginPath();
  for (let i = 0; i < 34; i++) {
    const x = ((i + 0.5) / 34) * W;
    ctx.moveTo(x, 0);
    ctx.lineTo(x, H * k * (0.12 + 0.2 * Math.abs(Math.sin(i * 12.9898))));
  }
  ctx.stroke();
  if (f) {
    const cw = f.d * 1.5, cx = f.x + Math.sin(t * 1.2) * f.d * 0.15;
    const cy = Math.max(cw * 0.42, f.y - f.d * 2.5);
    ctx.globalAlpha = k;
    ctx.strokeStyle = '#8fd8ff';
    ctx.lineWidth = Math.max(1.5, f.d * 0.045);
    ctx.lineCap = 'round';
    ctx.beginPath();
    for (let i = 0; i < 16; i++) {
      const p = (t * 1.7 + i * 0.37) % 1;
      const x = cx + (((i * 0.618) % 1) - 0.5) * cw * 1.7;
      const y = cy + p * f.d * 2.6;
      ctx.moveTo(x, y);
      ctx.lineTo(x - f.d * 0.04, y + f.d * 0.2);
    }
    ctx.stroke();
    const puffs = [[-0.6, 0.06, 0.32], [-0.22, -0.12, 0.42], [0.24, -0.08, 0.38], [0.62, 0.08, 0.3], [0, 0.12, 0.4]];
    for (const [grow, fill] of [[f.d * 0.05, '#14123a'], [0, '#8d95bd']]) {
      for (const [x, y, r] of puffs) ellipse(ctx, cx + x * cw, cy + y * cw, r * cw + grow, r * cw * 0.72 + grow, fill);
    }
    for (const [x, y, r] of puffs) ellipse(ctx, cx + (x - 0.04) * cw, cy + (y - 0.07) * cw, r * cw * 0.72, r * cw * 0.45, '#b5bcdc');
  }
  ctx.restore();
}

/** One jagged lightning bolt. */
export function drawBolt(ctx, x0, y0, x1, y1, width) {
  const pts = [[x0, y0]];
  const n = 7, dx = x1 - x0, dy = y1 - y0;
  for (let i = 1; i < n; i++) {
    const j = (Math.random() - 0.5) * 0.35;
    pts.push([x0 + (dx * i) / n - dy * j, y0 + (dy * i) / n + dx * j]);
  }
  pts.push([x1, y1]);
  ctx.save();
  ctx.lineJoin = 'round';
  for (const [w, c] of [[width * 3.5, 'rgba(255,60,200,0.45)'], [width, '#ffffff']]) {
    ctx.strokeStyle = c;
    ctx.lineWidth = w;
    ctx.beginPath();
    for (const [x, y] of pts) ctx.lineTo(x, y);
    ctx.stroke();
  }
  ctx.restore();
}

/** Manga focus lines: wedges from the border pointing at (cx, cy). */
export function drawSpeedLines(ctx, cx, cy, W, H, alpha, color = '#ffffff') {
  const R = Math.hypot(W, H);
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = color;
  ctx.beginPath();
  for (let i = 0; i < 64; i++) {
    const a = ((i + Math.random() * 0.8) / 64) * TAU;
    const w = 0.006 + Math.random() * 0.018;
    const r = Math.min(W, H) * (0.42 + Math.random() * 0.22);
    ctx.moveTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
    ctx.lineTo(cx + Math.cos(a - w) * R, cy + Math.sin(a - w) * R);
    ctx.lineTo(cx + Math.cos(a + w) * R, cy + Math.sin(a + w) * R);
    ctx.closePath();
  }
  ctx.fill();
  ctx.restore();
}

/** Spiky comic burst with a word in it. t = seconds since the hit, dur = total length. */
export function drawImpactWord(ctx, word, x, y, size, t, dur) {
  const s = popScale(Math.min(1, t / 0.16));
  const fade = Math.min(1, (dur - t) / 0.2);
  if (s <= 0 || fade <= 0) return;
  ctx.save();
  ctx.globalAlpha = fade;
  ctx.translate(x + (Math.random() - 0.5) * 6 * fade, y + (Math.random() - 0.5) * 6 * fade);
  ctx.rotate(-0.12);
  ctx.scale(s, s);
  const spikes = 18;
  for (const [grow, fill] of [[1.1, '#16102b'], [1, '#ffd21f'], [0.8, '#ff3d6e']]) {
    ctx.fillStyle = fill;
    ctx.beginPath();
    for (let i = 0; i < spikes * 2; i++) {
      const a = (i / (spikes * 2)) * TAU;
      const r = i % 2 ? 0.74 : 1 + 0.18 * Math.sin(i * 5.3);
      ctx.lineTo(Math.cos(a) * size * 1.5 * r * grow, Math.sin(a) * size * 0.95 * r * grow);
    }
    ctx.closePath();
    ctx.fill();
  }
  ctx.font = `900 ${Math.round(size * 0.78)}px Impact, "Arial Black", sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  ctx.lineWidth = size * 0.16;
  ctx.strokeStyle = '#16102b';
  ctx.strokeText(word, 0, 0);
  ctx.fillStyle = '#ffffff';
  ctx.fillText(word, 0, 0);
  ctx.restore();
}
