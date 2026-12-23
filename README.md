# Gesture FX

Hand-gesture video effects for your webcam and video calls. All processing runs on your laptop.

**[Try the live demo](https://yusufhasanaditta.github.io/gesture-fx/)** · **[Download the Chrome extension (zip)](https://yusufhasanaditta.github.io/gesture-fx/gesture-fx-extension.zip)**

To install the zip: unzip it, open `chrome://extensions`, turn on **Developer mode**, click **Load unpacked** and pick the unzipped folder that contains `manifest.json`.

| Gesture | Effect |
|---|---|
| ✋ Open palm (hold ~1s) | **Vanish**: a puff of smoke and you are gone |
| ✌️ Peace sign | **Shadow Clones**: solid copies of you |
| 👍 Thumbs up | **Sparkle Eyes**: huge glittery anime eyes, blush and stars |
| 👎 Thumbs down | **Waterfall Tears**: rivers of tears and your own rain cloud |
| ☝️ Point up | **Power Aura**: rising flames and lightning around you |
| 🤟 Thumb, index and little finger up | **Chibi Head**: giant head |
| ✊ Fist | **Impact Punch**: speed lines, screen shake and a comic BAM! |

Every effect except Impact Punch stays on until you repeat the gesture. They can be combined: clones + chibi + sparkle eyes works.

Kill switch: **Alt+Shift+G** turns all effects off and on.

## Setup (once)

```bash
npm install
npm run models     # downloads the MediaPipe models (~9 MB) into public/
```

## 1. Try it: demo page

```bash
npm run dev        # open http://localhost:5173 and press "Start camera"
```

## Full invisibility: do this once per call
Step completely out of the camera view for about 3 seconds. The empty room is saved, and the popup says **"Vanish is ready ✓"**. From then on, vanishing shows the saved room, so your outline and your shadow are gone too.

- Before that, vanish only guesses what is behind you, and you will see a blurry patch.
- If you move the laptop, step out again.
- While you are vanished the picture is the saved room, so other people or pets are hidden too.

## 2. Use it in calls: Chrome extension

**Easiest:** double-click **`Install Gesture FX.bat`** in the project folder. It builds the extension, copies the folder path to your clipboard, and opens the folder and `chrome://extensions` for you. Then:

1. Turn on **Developer mode** (switch at the top right of `chrome://extensions`).
2. Click **Load unpacked**. In the folder picker, click the address bar, press **Ctrl+V**, press Enter, then click **Select Folder**.
3. Open any video call or video chat site in Chrome and turn your camera on: Google Meet, OmeTV, Zoom (web), Teams (web), Discord, Whereby, Jitsi and others. Your camera now has effects.
4. The toolbar popup can turn effects on and off, fire effects by button, and capture the background.

By hand instead: `npm run build:ext`, then do the same steps with the `dist-ext` folder.

**Common install mistakes:**
- **"Manifest file is missing or unreadable":** you picked the project folder. Pick `dist-ext` inside it.
- **"Could not load javascript 'inject.js'":** you picked the `extension` folder. That is the source code, not the built extension. Pick `dist-ext`.
- **Dragging a `.zip` or `.crx` file onto Chrome does not work.** Chrome only accepts unpacked folders from outside the Web Store.
- **No Developer mode switch:** a school or work account may manage this Chrome. Use your own Chrome profile.

If you turn effects on in the middle of a call, switch your camera off and on in the call so it picks them up. After installing or reloading the extension, **refresh the call tab**.

**OmeTV and other random video chats:** these sites may skip or report you if they can't see a face, so a long *vanish* can get you skipped. The other effects keep you visible.

## Troubleshooting in Google Meet
- **After updating:** click reload on Gesture FX in `chrome://extensions`, then **refresh the Meet tab**.
- **Turn off Meet's own "Apply visual effects"** (background blur and replacement). Running both at once is slow.
- **Check speed:** open the toolbar popup during the call. It shows fps and ms per frame. Under about 40 ms is smooth.
- **Use hardware acceleration:** Chrome Settings → System → "Use graphics acceleration when available" must be ON.
- If the effects ever fail, the extension sends your normal camera, so a call is never broken.

## Not yet: Zoom desktop app, Teams desktop and others
Desktop apps don't go through Chrome, so they need the **virtual camera** (phase 3 in the plan).

## Chrome Web Store
`npm run build:store` makes the zip to upload. The listing text, privacy answers and steps are in [store/LISTING.md](store/LISTING.md), and the pictures are in [store/images/](store/images/).

## Development
- Every push to `main` runs the tests, then updates the live demo and the extension zip.
- `npm test` runs the unit tests (gesture gate, frame history, particles, empty-room check).
- Engine: [src/engine/](src/engine/). Demo: [demo/](demo/). Extension: [extension/](extension/).
- Design: [docs/specs/](docs/specs/). Plan: [docs/plans/](docs/plans/).
