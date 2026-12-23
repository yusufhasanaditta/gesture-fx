import { describe, it, expect } from 'vitest';
import { createFrameHistory } from '../src/engine/frameHistory.js';

const make = () => ({ v: null });

describe('frameHistory', () => {
  it('returns null when empty', () => {
    expect(createFrameHistory(4, make).get(0)).toBeNull();
  });

  it('get(0) is newest, get(1) previous', () => {
    const h = createFrameHistory(4, make);
    h.push(s => (s.v = 1));
    h.push(s => (s.v = 2));
    expect(h.get(0).v).toBe(2);
    expect(h.get(1).v).toBe(1);
  });

  it('wraps after capacity', () => {
    const h = createFrameHistory(3, make);
    for (let i = 1; i <= 5; i++) h.push(s => (s.v = i));
    expect(h.size).toBe(3);
    expect(h.get(0).v).toBe(5);
    expect(h.get(2).v).toBe(3);
  });

  it('clamps framesAgo beyond size to the oldest frame', () => {
    const h = createFrameHistory(10, make);
    h.push(s => (s.v = 'a'));
    h.push(s => (s.v = 'b'));
    expect(h.get(24).v).toBe('a');
  });

  it('reuses slot objects', () => {
    const h = createFrameHistory(2, make);
    h.push(s => (s.v = 1));
    const first = h.get(0);
    h.push(s => (s.v = 2));
    h.push(s => (s.v = 3));
    expect(h.get(0)).toBe(first);
  });
});
