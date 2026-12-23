import { createEngine, GESTURE_MAP } from '../src/engine/index.js';

const $ = (id) => document.getElementById(id);
const EMOJI = { Open_Palm: '✋', Victory: '✌️', Thumb_Up: '👍', Thumb_Down: '👎', Pointing_Up: '☝️', ILoveYou: '🤟', Closed_Fist: '✊' };

let engine = null;

// gesture list with clickable "try it" buttons
const list = $('gestures');
for (const [g, v] of Object.entries(GESTURE_MAP)) {
  const li = document.createElement('li');
  li.dataset.effect = v.effect;
  li.innerHTML = `<span class="emoji">${EMOJI[g]}</span>
    <span class="name">${v.label}<small>hold ${(v.holdMs / 1000).toFixed(1)}s</small></span>
    <button class="try" disabled>Try</button>`;
  li.querySelector('button').onclick = () => engine?.trigger(v.effect);
  list.appendChild(li);
}

function setStatus(text, kind = '') {
  $('status').textContent = text;
  $('status').className = 'pill ' + kind;
}

const ROOM_TIPS = {
  ready: 'Empty room saved ✓ Invisibility is complete.',
  waiting: 'Step out of the camera view now…',
  none: 'Step out of the camera view for about 3 seconds, so the empty room can be saved.',
};
function roomTip(text, ok = false) {
  $('bg-status').textContent = text;
  $('bg-status').classList.toggle('ok', ok);
}

function onEvent(e) {
  if (e.type === 'gesture') {
    const hold = $('hold');
    const info = e.gesture && GESTURE_MAP[e.gesture];
    if (info && e.progress > 0 && e.progress < 1) {
      hold.hidden = false;
      $('hold-label').textContent = `${EMOJI[e.gesture]} ${info.label}`;
      $('hold-fill').style.width = `${e.progress * 100}%`;
    } else {
      hold.hidden = true;
    }
  } else if (e.type === 'state') {
    $('enabled').checked = e.state.enabled;
    for (const li of list.children) {
      li.classList.toggle('active', !!e.state[li.dataset.effect]);
    }
    setStatus(e.state.enabled ? 'Live' : 'Paused', e.state.enabled ? 'live' : 'paused');
  } else if (e.type === 'trigger') {
    const li = list.querySelector(`[data-effect="${e.effect}"]`);
    li?.classList.remove('flash'); void li?.offsetWidth; li?.classList.add('flash');
  } else if (e.type === 'background') {
    roomTip(ROOM_TIPS[e.room], e.room === 'ready');
  } else if (e.type === 'need-room') {
    roomTip('Not fully invisible yet: step out of the camera view for 3 seconds, then try again.');
  } else if (e.type === 'capture-failed') {
    roomTip('Not saved: you were still in the picture. Step fully out of view and try again.');
  } else if (e.type === 'error') {
    console.warn('[gesture-fx]', e.error);
  }
}

$('start').onclick = async () => {
  $('start').disabled = true;
  setStatus('Loading models…');
  try {
    const cam = await navigator.mediaDevices.getUserMedia({ video: { width: 1280, height: 720 }, audio: false });
    engine = await createEngine(cam.getVideoTracks()[0], { assetBase: new URL('./', location.href).href, onEvent });
    $('out').srcObject = new MediaStream([engine.track]);
    $('start-overlay').hidden = true;
    list.querySelectorAll('.try').forEach((b) => (b.disabled = false));
    setInterval(() => {
      $('fps').textContent = `${engine.state.fps.toFixed(0)} fps · ${engine.state.procMs.toFixed(0)} ms/frame`;
    }, 500);
  } catch (err) {
    console.error(err);
    setStatus('Error: ' + (err.message || err), 'paused');
    $('start').disabled = false;
  }
};

$('enabled').onchange = (e) => engine?.setEnabled(e.target.checked);
$('mirror').onchange = (e) => $('out').classList.toggle('mirror', e.target.checked);
$('out').classList.add('mirror');

$('bg').onclick = () => engine?.captureBackground(5000);
