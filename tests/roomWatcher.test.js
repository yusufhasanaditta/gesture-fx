import { describe, it, expect } from 'vitest';
import { createRoomWatcher } from '../src/engine/roomWatcher.js';

const feed = (w, cov, n, hands = 0) => Array.from({ length: n }, () => w.update(cov, hands));

describe('roomWatcher', () => {
  it('captures once the room has been empty long enough', () => {
    const w = createRoomWatcher({ steps: 5 });
    expect(feed(w, 0.3, 20).every((r) => r === null)).toBe(true);
    expect(feed(w, 0, 5)).toEqual([null, null, null, null, 'capture']);
  });

  it('a short dropout of the person mask never captures', () => {
    const w = createRoomWatcher({ steps: 5 });
    for (let i = 0; i < 10; i++) {
      expect(feed(w, 0, 4)).not.toContain('capture');
      w.update(0.3);
    }
  });

  it('a visible hand means the room is not empty', () => {
    const w = createRoomWatcher({ steps: 5 });
    expect(feed(w, 0, 30, 1).every((r) => r === null)).toBe(true);
    expect(w.looksEmpty()).toBe(false);
  });

  it('keeps refreshing while empty, and captures again on the next absence', () => {
    const w = createRoomWatcher({ steps: 5 });
    expect(feed(w, 0, 15).filter(Boolean)).toEqual(['capture', 'refresh', 'refresh']);
    w.update(0.3);
    expect(feed(w, 0, 5)).toContain('capture');
  });

  it('manual capture tolerates furniture, but refuses while you are there', () => {
    const w = createRoomWatcher();
    feed(w, 0.4, 20);
    expect(w.looksEmpty()).toBe(false);
    feed(w, 0.05, 5);
    expect(w.looksEmpty()).toBe(true);
  });
});
