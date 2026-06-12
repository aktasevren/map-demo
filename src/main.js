// src/main.js
import { createScene } from './render/scene.js';
import { setupSites } from './render/sites.js';

const hud = document.getElementById('hud');

function showError(label, err) {
  console.error(label, err);
  hud.style.background = '#7a1d1d';
  hud.innerHTML = `<b>HATA (${label}):</b> ${err && err.message ? err.message : err}`;
}
window.addEventListener('error', (e) => showError('global', e.error || e.message));
window.addEventListener('unhandledrejection', (e) => showError('promise', e.reason));

async function main() {
  const canvas = document.getElementById('app');
  const ctx = createScene(canvas);
  ctx.start();

  const setStatus = (msg) => { if (msg) hud.textContent = msg; };
  const setInfo = (html) => { hud.innerHTML = html; };

  const index = await fetch('/data/sites.json').then((r) => r.json());
  if (!index.length) throw new Error('sites.json boş — önce `npm run build:data`');
  setupSites(ctx, index, setStatus, setInfo);
}

main().catch((err) => showError('main', err));
