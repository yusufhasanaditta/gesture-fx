# Gesture FX — Design (approved 2026-12-22)

## Intent
Make a gesture on a laptop webcam and trigger a real-time video effect (vanish, shadow clones, etc.)
that is visible to others in Zoom / Google Meet / any video call. For fun.

## Goals
- Real-time (~30 fps) effects driven by hand gestures, running fully on-device.
- Works in browser calls (Meet, Zoom web) via a Chrome extension.
- Works in desktop apps (Zoom desktop, Teams, Discord) via a virtual camera app.
- One shared effects engine used by both delivery paths.

## Non-goals (for now)
- Cloud processing, accounts, recording/upload. Mobile.

## Anti-goals
- Effects firing by accident while talking with hands (hold-to-trigger + cooldown).
- Video leaving the laptop.
- Dropping the call frame rate so low the call looks broken.

## Approaches considered
1. Chrome extension only: easy install, but only browser-based calls.
2. Virtual camera only: works everywhere, needs a native install.
3. **Shared web engine + both delivery paths (picked):** one engine (MediaPipe + canvas),
   delivered via (a) a Chrome extension that overrides `getUserMedia`, (b) a desktop
   virtual-camera app. Covers every call app with one set of effects.

## Decided
- Engine: MediaPipe Tasks Vision (GestureRecognizer for hands, ImageSegmenter for person mask),
  canvas compositing, output via `canvas.captureStream()`.
- Gestures → effects:
  - Open palm (hold) → Vanish toggle (fade with shimmer, clean background plate remains)
  - Victory ✌️ → Shadow Clones (time-delayed copies)
  - Thumbs up 👍 → Confetti
  - Pointing up ☝️ → Energy blast from fingertip
  - Closed fist (hold) → Time freeze of the person
- Safety: hold time + cooldown per gesture, master on/off, kill-switch hotkey.
- Privacy: all processing local; network only to load model files.
- Build order: (1) standalone web demo, (2) Chrome extension, (3) virtual camera app, (4) more effects.

## Left to the builder
- Visual styling of effects, panel UI, thresholds.
- Virtual camera tech in phase 3.
