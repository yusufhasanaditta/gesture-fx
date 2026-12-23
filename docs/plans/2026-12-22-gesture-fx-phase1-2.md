# Gesture FX — Phase 1 (web demo) + Phase 2 (Chrome extension) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A shared gesture-effects engine, shown in a standalone webcam demo page and injected into browser video calls by a Chrome extension.

**Architecture:** `src/engine/` turns a camera `MediaStreamTrack` into an effected `MediaStreamTrack` (canvas `captureStream`). MediaPipe GestureRecognizer drives a hold/cooldown gate that toggles effects; ImageSegmenter gives a person mask used for vanish/clones/freeze. The demo page and the extension's MAIN-world `getUserMedia` override both call `createEngine()`.

**Tech Stack:** Vanilla JS (ES modules), Vite (demo dev server + IIFE lib build for extension), Vitest (pure logic tests), `@mediapipe/tasks-vision`, Chrome Manifest V3.

**Spec:** `docs/specs/2026-12-22-gesture-fx-design.md`

## Global Constraints
- All processing local; network only for model files (fetched once by `npm run models` into `public/models/`).
- Gesture → effect map: Open_Palm→vanish (toggle), Victory→clones (toggle), Thumb_Up→confetti, Pointing_Up→blast, Closed_Fist→freeze (toggle).
- Every trigger requires hold + release + cooldown (no accidental re-fire).
- Kill switch hotkey: `Alt+Shift+G` (disables all effects, passes camera through).
- Target ≥ 24 fps output at 640×480 on a typical laptop; gesture inference every 2nd frame.

## Review Focus
1. Gesture flickers for one frame mid-hold (MediaPipe noise) → hold tolerates a short dropout (≤150 ms) without resetting. Test in Task 1.
2. Holding a gesture forever → fires exactly once until released. Test in Task 1.
3. Call app stops the track (leaving call) → engine stops source camera and its loop. Task 4 `stop()`.
4. Page calls getUserMedia audio-only → override passes through untouched. Task 6.
5. Clone delay larger than history → clamps to oldest frame, never undefined. Test in Task 2.

---

### Task 1: Gesture gate (hold / cooldown / release)
**Files:** Create `src/engine/gestureGate.js`; Test `tests/gestureGate.test.js`
**Produces:** `createGestureGate(config: Record<string,{holdMs,cooldownMs}>, {dropoutMs=150}) → { update(gesture|null, nowMs): string|null, progress(nowMs): {gesture, ratio} }` — `update` returns the gesture name on the frame it fires, else null.
- [ ] Tests: fires after holdMs; not before; once while held; re-fires after release + cooldown; not during cooldown; 100 ms dropout doesn't reset; 300 ms dropout does; unknown gesture ignored.
- [ ] Implement, `npx vitest run` → PASS.

### Task 2: Frame history ring buffer
**Files:** Create `src/engine/frameHistory.js`; Test `tests/frameHistory.test.js`
**Produces:** `createFrameHistory(capacity, makeSlot) → { push(fill(slot)), get(framesAgo): slot|null, size }` — reuses slots; `get` clamps to oldest; null when empty.
- [ ] Tests: empty → null; get(0) newest; wraps; clamps; slot identity reused.
- [ ] Implement → PASS.

### Task 3: Particle system
**Files:** Create `src/engine/particles.js`; Test `tests/particles.test.js`
**Produces:** `createParticles(max=600) → { burstConfetti(x,y,count), blast(x,y,dirX,dirY,count), step(dtSec), draw(ctx), count }`.
- [ ] Tests: burst adds count capped at max; dead particles removed after life; gravity increases vy.
- [ ] Implement → PASS.

### Task 4: Vision + compositor + engine
**Files:** `src/engine/vision.js`, `src/engine/compositor.js`, `src/engine/engine.js`, `src/engine/index.js`, `scripts/fetch-models.mjs`
**Produces:** `createEngine(sourceTrack, {assetBase, showHud?, onEvent?}) → Promise<{ track, setEnabled(b), toggle(effect), trigger(effect), captureBackground(), stop(), state }>`. `assetBase` holds `models/gesture_recognizer.task`, `models/selfie_segmenter.tflite`, `wasm/`.
- Background plate updated from non-person pixels each frame; vanish = plate + shimmer fade; clones = 3 delayed cutouts (8/16/24 frames) offset and tinted; freeze = plate + frozen cutout; blast/confetti via particles.
- [ ] Verified manually through Task 5.

### Task 5: Demo page
**Files:** `index.html`, `demo/main.js`, `demo/style.css`, `vite.config.js`, `package.json`
- [ ] `npm run dev` → effected webcam, gesture HUD, effect buttons, capture background, kill switch.

### Task 6: Chrome extension
**Files:** `extension/manifest.json`, `extension/inject.js` (MAIN world), `extension/bridge.js` (ISOLATED), `extension/popup.html`, `extension/popup.js`, `vite.ext.config.js`, `scripts/build-ext.mjs`
- MAIN world overrides `getUserMedia`; video + enabled → engine track + original audio; audio-only passes through. Bridge passes `chrome.runtime.getURL('')` and enabled flag via `data-gfx-*` attribute + `postMessage`.
- [ ] `npm run build:ext` → `dist-ext/` loads unpacked; Meet preview shows effects.
