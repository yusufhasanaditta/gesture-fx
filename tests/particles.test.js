import { describe, it, expect } from 'vitest';
import { createParticles } from '../src/engine/particles.js';

describe('particles', () => {
  it('burst adds particles, capped at max', () => {
    const p = createParticles(50);
    p.stars(100, 100, 30);
    expect(p.count).toBe(30);
    p.stars(100, 100, 30);
    expect(p.count).toBe(50);
  });

  it('removes particles after their life ends', () => {
    const p = createParticles();
    p.sparks(0, 0, 1, 0, 20);
    for (let i = 0; i < 300; i++) p.step(1 / 30);
    expect(p.count).toBe(0);
  });

  it('smoke puffs grow and drift, then disappear', () => {
    const p = createParticles();
    p.smoke(100, 100, 10);
    expect(p.count).toBe(10);
    const s0 = p.list[0].size;
    p.step(0.2);
    expect(p.list[0].size).toBeGreaterThan(s0);
    for (let i = 0; i < 60; i++) p.step(1 / 30);
    expect(p.count).toBe(0);
  });

  it('stars float upwards', () => {
    const p = createParticles();
    p.stars(0, 0, 1);
    const y0 = p.list[0].y;
    p.step(0.1);
    expect(p.list[0].y).toBeLessThan(y0);
  });
});
