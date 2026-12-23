/**
 * Turns a noisy per-frame gesture label into clean one-shot triggers.
 * A gesture fires once after being held for holdMs, then must be released
 * (and its cooldown elapsed) before it can fire again. Short dropouts
 * (e.g. one missed frame) don't break a hold.
 */
export function createGestureGate(config, { dropoutMs = 150 } = {}) {
  let current = null;      // gesture being held
  let startMs = 0;         // when the current hold started
  let lastSeenMs = 0;      // last frame the current gesture was seen
  let firedThisHold = false;
  const cooldownUntil = {};

  function reset() {
    current = null;
    firedThisHold = false;
  }

  function update(gesture, nowMs) {
    const known = gesture && config[gesture] ? gesture : null;

    if (!known || known !== current) {
      // tolerate a brief dropout of the current gesture
      if (current && !known && nowMs - lastSeenMs <= dropoutMs) return null;
      reset();
      if (!known) return null;
      current = known;
      startMs = nowMs;
    }
    lastSeenMs = nowMs;

    if (firedThisHold) return null;
    if (nowMs < (cooldownUntil[current] ?? 0)) return null;
    if (nowMs - startMs < config[current].holdMs) return null;

    firedThisHold = true;
    cooldownUntil[current] = nowMs + config[current].cooldownMs;
    return current;
  }

  function progress(nowMs) {
    if (!current || firedThisHold || nowMs < (cooldownUntil[current] ?? 0)) {
      return { gesture: current, ratio: 0 };
    }
    return { gesture: current, ratio: Math.min(1, (nowMs - startMs) / config[current].holdMs) };
  }

  return { update, progress, reset };
}
