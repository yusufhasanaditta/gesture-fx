const EFFECTS = [
  ['✋', 'Vanish', 'vanish', 'hold open palm'],
  ['✌️', 'Shadow Clones', 'clones', 'peace sign'],
  ['👍', 'Sparkle Eyes', 'eyes', 'thumbs up'],
  ['👎', 'Waterfall Tears', 'cry', 'thumbs down'],
  ['☝️', 'Power Aura', 'aura', 'point up'],
  ['🤟', 'Chibi Head', 'chibi', 'thumb, index and little finger'],
  ['✊', 'Impact Punch', 'impact', 'hold fist'],
];

async function activeTab() {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  return tab;
}

async function send(msg) {
  const tab = await activeTab();
  if (!tab?.id) return null;
  try { return await chrome.tabs.sendMessage(tab.id, msg); } catch { return null; }
}

const list = document.getElementById('list');
for (const [emoji, name, effect, hint] of EFFECTS) {
  const li = document.createElement('li');
  li.innerHTML = `<span class="e">${emoji}</span><span class="n">${name}<br><small>${hint}</small></span><button>Fire</button>`;
  li.querySelector('button').onclick = () => send({ type: 'trigger', effect });
  list.appendChild(li);
}

const enabledBox = document.getElementById('enabled');
chrome.storage.local.get({ enabled: true }, ({ enabled }) => (enabledBox.checked = enabled));
enabledBox.onchange = () => chrome.storage.local.set({ enabled: enabledBox.checked });

const ROOM = {
  ready: ['Vanish is ready ✓ The empty room is saved.', 'status on'],
  waiting: ['Step out of the camera view now…', 'status warn'],
  none: ['Vanish needs one step: leave the camera view for 3 seconds.', 'status warn'],
};

document.getElementById('bg').onclick = async () => {
  await send({ type: 'capture-bg' });
  refresh();
};

async function refresh() {
  const s = await send({ type: 'status' });
  const el = document.getElementById('status'), room = document.getElementById('room');
  el.className = 'status';
  room.textContent = '';
  if (!s) el.textContent = 'Not active on this tab. Refresh the tab (needed after installing or reloading the extension).';
  else if (s.active) {
    el.textContent = `Effects live · ${s.fps} fps · ${s.ms} ms per frame`;
    el.className = 'status on';
    [room.textContent, room.className] = ROOM[s.room] || ROOM.none;
  }
  else el.textContent = 'Ready: turn your camera on in the call.';
}
refresh();
setInterval(refresh, 1000);
