# Chrome Web Store: what to upload and paste

## Before you start
1. Open the [Developer Dashboard](https://chrome.google.com/webstore/devconsole) with the Google account that should own the extension.
2. Turn on 2-Step Verification for that account. It is required to publish.
3. Pay the one-time registration fee ($5).
4. On the **Account** page, add and verify a contact email. Use one you don't mind being shown to users.

## Upload
Click **New item** and upload `gesture-fx-webstore-0.3.1.zip` from the [latest release](https://github.com/yusufhasanaditta/gesture-fx/releases/latest). Do not upload `gesture-fx-extension.zip`: that one is for installing by hand.

## Store listing tab

**Title and summary:** filled in from the zip.

**Description:**

```
Gesture FX turns hand signs into live effects on your own camera, right inside video calls and video chats in Chrome.

THE EFFECTS
• Open palm: Vanish in a puff of smoke
• Peace sign: Shadow Clones appear beside you
• Thumbs up: Sparkle Eyes, big and glittery
• Thumbs down: Waterfall Tears and your own rain cloud
• Point up: Power Aura with flames and lightning
• Thumb, index and little finger up: Chibi Head
• Fist: Impact Punch with speed lines and a comic "BAM!"

Repeat a sign to switch its effect off. Impact Punch ends by itself. You can combine effects.

HOW TO USE IT
1. Install Gesture FX and refresh the tab with your call.
2. Turn your camera on and hold up a sign for about a second.
3. For a complete Vanish, step out of the camera view once for about 3 seconds, so it can learn your empty room.

You can also start effects from the toolbar button. Alt+Shift+G switches all effects off and on.

PRIVATE BY DESIGN
All effects are made on your own device. The extension does not record or save your video, and the developer never receives it. There is no account, no ads and no tracking.

GOOD TO KNOW
• It works with websites that use your camera in Chrome. It does not work in desktop apps.
• It needs a reasonably fast computer with graphics acceleration on in Chrome.
• While you are vanished, the picture is a still of your room.

Gesture FX is an independent project. It is not made or endorsed by any video call service.
```

**Category:** Just for Fun
**Language:** English

**Pictures** (in [store/images/](images/)):

| Field | File |
|---|---|
| Store icon (128x128) | [extension/icons/icon128.png](../extension/icons/icon128.png) |
| Screenshots (1280x800) | `screenshot-1` to `screenshot-5`, in that order |
| Small promo tile (440x280) | `promo-small-440x280.png` |
| Marquee promo tile (1400x560) | `promo-marquee-1400x560.png` |

**Homepage URL:** https://yusufhasanaditta.github.io/gesture-fx/
**Support URL:** https://github.com/yusufhasanaditta/gesture-fx/issues

## Privacy tab

**Single purpose:**

```
Adds hand-gesture-triggered visual effects to the user's own camera video on websites that use the camera.
```

**Justification for `storage`:**

```
Saves one setting on the device: whether effects are switched on or off.
```

**Justification for host permissions (all https sites):**

```
The extension applies effects to the user's own camera on whichever video call or video chat website they choose. Any https website can offer a video call, including self-hosted ones, so a fixed list would not work. The script must be in place before the page requests the camera, so it runs at document_start. It wraps navigator.mediaDevices.getUserMedia and, while the camera is on, listens for one keyboard shortcut (Alt+Shift+G). It does not collect page content, and it makes no network requests to any server. The models are bundled in the package.
```

**Remote code:** choose **No, I am not using remote code**. All JavaScript, WebAssembly and models are inside the zip.

**Data usage:** state that you do not collect any user data, then read and tick the certification boxes. The reason: video is processed on the user's device and never sent to the developer.

**Privacy policy URL:** https://yusufhasanaditta.github.io/gesture-fx/privacy.html

## Distribution tab
Free, all regions. For **Visibility**, choose **Unlisted** if you want to try the store version with friends first. You can switch to **Public** later.

## Test instructions tab

```
No account is needed. A webcam is needed.
1. Install, then open https://webrtc.github.io/samples/src/content/getusermedia/gum/ and click "Open camera".
2. Wait a few seconds for the models to load. Hold a peace sign up to the camera for about one second: clones appear beside you. Repeat the sign to remove them.
3. Without gestures: open the toolbar popup on that tab and click "Fire" next to any effect.
4. For a complete Vanish: step out of the camera view until the popup says "Vanish is ready", return, and hold up an open palm.
```

## After you submit
Extensions that run on all websites usually get a closer review, so it can take longer than usual. If it is rejected, the email names the rule. To send an update, raise `version` in `extension/manifest.json`, run `npm run build:store` and upload the new zip from `dist-store/`.
