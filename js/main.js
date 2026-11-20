// Bootstrap: wires systems together, runs the fixed-cap game loop,
// registers the service worker and handles the PWA install prompt.

import { Game } from './game.js';
import { GestureController } from './input.js';
import { Audio } from './audio.js';
import { Progress } from './progress.js';
import { UI } from './ui.js';

const canvas = document.getElementById('game');
const overlay = document.getElementById('overlay');
const audio = new Audio();
const progress = new Progress();
const game = new Game(canvas, overlay, audio);
const ui = new UI(game, progress, audio);
const input = new GestureController(overlay);

input.enabled = true;
input.onFirstTouch = () => audio.unlock();
input.onAim = (g) => game.setAim(g);
input.onThrow = (g) => game.throw(g);
input.onCancel = () => game.setAim(null);

window.addEventListener('resize', () => game.resize());
document.addEventListener('visibilitychange', () => { if (document.hidden) ui.pause(); });

let last = performance.now();
const fpsEl = document.getElementById('fps');
let fpsFrames = 0, fpsT = 0;
function frame(now) {
  const raw = (now - last) / 1000;
  const dt = Math.min(0.05, raw);
  last = now;
  fpsFrames++; fpsT += raw;
  if (fpsT >= 0.5) { fpsEl.textContent = `${Math.round(fpsFrames / fpsT)} fps`; fpsFrames = 0; fpsT = 0; }
  game.update(dt);
  game.render();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

ui.show('title');

// Debug hook for automated testing in the browser console.
window.__shuriken = { game, ui, progress };

// ---------- PWA ----------
// Skipped on localhost so edits show up immediately (add ?sw=1 to test offline mode).
const isLocal = ['localhost', '127.0.0.1'].includes(location.hostname) && !location.search.includes('sw=1');
if ('serviceWorker' in navigator && location.protocol !== 'file:' && !isLocal) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('sw.js').catch((err) => console.warn('SW registration failed', err));
  });
}

let deferredPrompt = null;
const installBtn = document.getElementById('btn-install');
window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  deferredPrompt = e;
  installBtn.classList.remove('hidden');
});
installBtn.addEventListener('click', async () => {
  if (!deferredPrompt) return;
  deferredPrompt.prompt();
  await deferredPrompt.userChoice;
  deferredPrompt = null;
  installBtn.classList.add('hidden');
});
window.addEventListener('appinstalled', () => installBtn.classList.add('hidden'));
