/** Tiny particle system: twinkling stars, energy sparks and smoke. */
import { starPath } from './anime.js';

const STAR_COLORS = ['#ffffff', '#fff1a8', '#ffb3ec', '#b9f3ff'];

export function createParticles(max = 600) {
  const list = [];

  function add(p) {
    if (list.length < max) list.push(p);
  }

  /** Four-point sparkles that drift up and twinkle. */
  function stars(x, y, count = 12, spread = 80) {
    for (let i = 0; i < count; i++) {
      add({
        kind: 'star',
        x: x + (Math.random() - 0.5) * spread * 2, y: y + (Math.random() - 0.5) * spread * 2,
        vx: (Math.random() - 0.5) * 40, vy: -15 - Math.random() * 45,
        life: 0.6 + Math.random() * 0.8, age: 0,
        size: 5 + Math.random() * 13, rot: Math.random() * 0.4, vr: (Math.random() - 0.5) * 2,
        color: STAR_COLORS[(Math.random() * STAR_COLORS.length) | 0],
      });
    }
  }

  function sparks(x, y, dirX, dirY, count = 80) {
    const len = Math.hypot(dirX, dirY) || 1;
    const dx = dirX / len, dy = dirY / len;
    for (let i = 0; i < count; i++) {
      const spread = (Math.random() - 0.5) * 0.5;
      const cos = Math.cos(spread), sin = Math.sin(spread);
      const speed = 500 + Math.random() * 700;
      add({
        kind: 'energy', x, y,
        vx: (dx * cos - dy * sin) * speed, vy: (dx * sin + dy * cos) * speed,
        life: 0.5 + Math.random() * 0.6, age: 0,
        size: 3 + Math.random() * 7, rot: 0, vr: 0,
        color: Math.random() < 0.5 ? '#ff8ae0' : '#a88bff',
      });
    }
  }

  /** Billowy smoke cloud (used when clones pop in / out). */
  function smoke(x, y, count = 24, spread = 70) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const speed = 60 + Math.random() * 200;
      add({
        kind: 'smoke',
        x: x + (Math.random() - 0.5) * spread,
        y: y + (Math.random() - 0.5) * spread * 1.8,
        vx: Math.cos(a) * speed, vy: Math.sin(a) * speed - 40,
        life: 0.6 + Math.random() * 0.5, age: 0,
        size: 25 + Math.random() * 35, grow: 80 + Math.random() * 90,
        rot: 0, vr: 0, shade: Math.random() < 0.5 ? 0 : 1,
      });
    }
  }

  function step(dt) {
    for (let i = list.length - 1; i >= 0; i--) {
      const p = list[i];
      p.age += dt;
      if (p.age >= p.life) { list.splice(i, 1); continue; }
      if (p.kind === 'smoke') {
        p.vx *= 1 - 3 * dt;
        p.vy = p.vy * (1 - 3 * dt) - 25 * dt;
        p.size += p.grow * dt;
      } else if (p.kind === 'star') {
        p.rot += p.vr * dt;
      } else {
        p.vx *= 1 - 2 * dt;
        p.vy *= 1 - 2 * dt;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }
  }

  let smokeSprites = null;
  function makeSmokeSprites() {
    return [['#ffffff', '#f1f1f4', 'rgba(185,185,198,0.9)'], ['#ececf0', '#d9d9e0', 'rgba(160,160,175,0.9)']].map(([a, b, c]) => {
      const s = document.createElement('canvas');
      s.width = s.height = 128;
      const g = s.getContext('2d');
      const grad = g.createRadialGradient(64, 64, 0, 64, 64, 64);
      grad.addColorStop(0, a);
      grad.addColorStop(0.6, b);
      grad.addColorStop(0.85, c);
      grad.addColorStop(1, 'rgba(160,160,175,0)');
      g.fillStyle = grad;
      g.fillRect(0, 0, 128, 128);
      return s;
    });
  }

  function draw(ctx) {
    if (!list.length) return;
    ctx.save();
    for (const p of list) {
      const fade = 1 - p.age / p.life;
      ctx.globalAlpha = Math.max(0, fade);
      if (p.kind === 'smoke') {
        smokeSprites ??= makeSmokeSprites();
        ctx.globalAlpha = Math.max(0, Math.min(1, fade * 1.6)) * 0.9;
        ctx.drawImage(smokeSprites[p.shade], p.x - p.size, p.y - p.size, p.size * 2, p.size * 2);
      } else if (p.kind === 'star') {
        ctx.globalAlpha = 1;
        ctx.fillStyle = p.color;
        starPath(ctx, p.x, p.y, p.size * Math.sin((p.age / p.life) * Math.PI), p.rot);
        ctx.fill();
      } else {
        ctx.globalCompositeOperation = 'lighter';
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * fade + 1, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalCompositeOperation = 'source-over';
      }
    }
    ctx.restore();
  }

  return {
    list, stars, sparks, smoke, step, draw,
    /** Create sprites up front so the first smoke puff doesn't stutter. */
    prewarm() { smokeSprites ??= makeSmokeSprites(); },
    get count() { return list.length; },
  };
}
