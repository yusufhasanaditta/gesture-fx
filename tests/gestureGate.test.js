import { describe, it, expect } from 'vitest';
import { createGestureGate } from '../src/engine/gestureGate.js';

const cfg = { Open_Palm: { holdMs: 800, cooldownMs: 1000 }, Thumb_Up: { holdMs: 400, cooldownMs: 1000 } };

// feed the same gesture every 33ms from t0 to t1, return list of fire events
function hold(gate, g, t0, t1) {
  const fired = [];
  for (let t = t0; t <= t1; t += 33) {
    const r = gate.update(g, t);
    if (r) fired.push([r, t]);
  }
  return fired;
}

describe('gestureGate', () => {
  it('fires after holdMs and not before', () => {
    const gate = createGestureGate(cfg);
    expect(hold(gate, 'Open_Palm', 0, 760)).toEqual([]);
    const f = hold(gate, 'Open_Palm', 793, 900);
    expect(f.length).toBe(1);
    expect(f[0][0]).toBe('Open_Palm');
  });

  it('fires only once while held', () => {
    const gate = createGestureGate(cfg);
    expect(hold(gate, 'Open_Palm', 0, 5000).length).toBe(1);
  });

  it('re-fires after release and cooldown', () => {
    const gate = createGestureGate(cfg);
    hold(gate, 'Thumb_Up', 0, 500);
    hold(gate, null, 533, 1600);
    expect(hold(gate, 'Thumb_Up', 1633, 2200).length).toBe(1);
  });

  it('does not fire during cooldown', () => {
    const gate = createGestureGate(cfg);
    hold(gate, 'Thumb_Up', 0, 450);
    hold(gate, null, 483, 700);
    expect(hold(gate, 'Thumb_Up', 733, 1300).length).toBe(0);
  });

  it('tolerates a short dropout mid-hold', () => {
    const gate = createGestureGate(cfg);
    hold(gate, 'Open_Palm', 0, 400);
    hold(gate, null, 433, 500);
    expect(hold(gate, 'Open_Palm', 533, 900).length).toBe(1);
  });

  it('resets after a long dropout', () => {
    const gate = createGestureGate(cfg);
    hold(gate, 'Open_Palm', 0, 400);
    hold(gate, null, 433, 760);
    expect(hold(gate, 'Open_Palm', 793, 1400).length).toBe(0);
  });

  it('ignores unknown gestures', () => {
    const gate = createGestureGate(cfg);
    expect(hold(gate, 'ILoveYou', 0, 3000)).toEqual([]);
  });

  it('reports hold progress', () => {
    const gate = createGestureGate(cfg);
    hold(gate, 'Open_Palm', 0, 396);
    const p = gate.progress(400);
    expect(p.gesture).toBe('Open_Palm');
    expect(p.ratio).toBeCloseTo(0.5, 1);
  });
});
