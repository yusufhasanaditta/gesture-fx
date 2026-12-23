/**
 * Fixed-size ring buffer of reusable slots (e.g. canvases), so delayed
 * "shadow clone" frames cost no per-frame allocation.
 */
export function createFrameHistory(capacity, makeSlot) {
  const slots = [];
  let head = -1; // index of newest
  let size = 0;

  function push(fill) {
    head = (head + 1) % capacity;
    if (!slots[head]) slots[head] = makeSlot();
    fill(slots[head]);
    if (size < capacity) size++;
  }

  function get(framesAgo) {
    if (size === 0) return null;
    const n = Math.min(Math.max(0, framesAgo), size - 1);
    return slots[(head - n + capacity) % capacity];
  }

  return {
    push,
    get,
    get size() { return size; },
  };
}
