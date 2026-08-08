import { BLOCK_NAMES, BLOCK_SWATCH } from './textures.js';
import { gameSettings, applyQualityPreset, currentTier } from './settings.js';


let hotbarEl, hudInfo, blockTooltip, overlay;

export function initHUD() {
  const style = document.createElement('style');
  style.textContent = `
    * { margin: 0; padding: 0; box-sizing: border-box; }
    body { overflow: hidden; background: #000; font-family: 'Inter', sans-serif; }
    #overlay {
      position: fixed; inset: 0; background: rgba(0,0,0,0.4);
      display: flex; flex-direction: column; align-items: center; justify-content: center;
      z-index: 100; font-family: 'VT323', monospace;
    }
    .mc-title-container { position: relative; margin-bottom: 60px; }
    #mc-title-canvas {
      image-rendering: pixelated;
      display: block;
      filter: drop-shadow(0px 8px 6px rgba(0,0,0,0.7));
    }
    .mc-splash {
      position: absolute; right: -10px; bottom: 8px;
      color: #ffff00; font-size: 28px;
      transform: rotate(-20deg); text-shadow: 2px 2px 0px #3f3f00;
    }
    @keyframes pulse { from { transform: rotate(-20deg) scale(1); } to { transform: rotate(-20deg) scale(1.1); } }
    
    .mc-btn {
      width: 400px; height: 40px; margin-bottom: 10px;
      background: #737373; border: 2px solid #000;
      box-shadow: inset 2px 2px 0px 0px #a8a8a8, inset -2px -2px 0px 0px #383838;
      color: #fff; font-size: 24px; font-family: 'VT323', monospace;
      text-shadow: 2px 2px 0px #3f3f3f;
      cursor: pointer; display: flex; align-items: center; justify-content: center;
      user-select: none;
    }
    .mc-btn:hover {
      box-shadow: inset 2px 2px 0px 0px #fff, inset -2px -2px 0px 0px #555;
      color: #ffffa0;
    }
    .mc-btn-row { display: flex; gap: 10px; width: 400px; margin-bottom: 10px; }
    .mc-btn-half { flex: 1; margin-bottom: 0; }
    .mc-btn-small { width: 40px; flex: none; margin-bottom: 0; font-size: 20px; }
    .mc-btn-soon { opacity: 0.65; cursor: default; position: relative; }
    .mc-btn-soon .soon-badge {
      position: absolute; right: 10px; top: 50%; transform: translateY(-50%);
      font-size: 13px; color: #ffff00; font-family: 'VT323', monospace;
      text-shadow: 1px 1px 0 #3f3f00; letter-spacing: 1px;
    }
    .mc-btn-soon:hover { color: #fff; box-shadow: inset 2px 2px 0px 0px #a8a8a8, inset -2px -2px 0px 0px #383838; }
    #mc-toast {
      position: fixed; bottom: 120px; left: 50%; transform: translateX(-50%) translateY(20px);
      background: rgba(10,10,10,0.92); border: 2px solid #555; color: #fff;
      font-family: 'VT323', monospace; font-size: 22px; padding: 10px 28px;
      z-index: 200; opacity: 0; transition: opacity 0.2s, transform 0.2s;
      pointer-events: none;
    }
    #mc-toast.show { opacity: 1; transform: translateX(-50%) translateY(0); }
    #mc-options-panel {
      position: fixed; inset: 0; background: rgba(0,0,0,0.7);
      display: none; flex-direction: column; align-items: center; justify-content: center;
      z-index: 200; font-family: 'VT323', monospace;
    }
    #mc-options-panel h2 { color: #fff; font-size: 36px; margin-bottom: 20px; text-shadow: 2px 2px 0 #000; }
    .mc-opt-row { display: flex; align-items: center; justify-content: space-between;
      width: 420px; margin-bottom: 10px; color: #fff; font-size: 22px; }
    .mc-opt-row label { text-shadow: 1px 1px 0 #000; }
    .mc-opt-row span { color: #ffff00; font-size: 18px; min-width: 70px; text-align: right; }
    .mc-opt-row input[type=range] { width: 150px; cursor: pointer; accent-color: #fff; }
    .mc-opt-back { margin-top: 14px; }
    .mc-quality-btns { display: flex; gap: 6px; }
    .mc-quality-btn {
      padding: 2px 12px; font-family: 'VT323', monospace; font-size: 18px;
      background: #555; border: 2px solid #000; color: #ccc; cursor: pointer;
      box-shadow: inset 1px 1px 0 #888, inset -1px -1px 0 #222;
    }
    .mc-quality-btn.active { background: #4a7a4a; color: #fff; border-color: #2a5a2a; }
    .mc-quality-btn:hover { color: #ffffa0; }
    
    #crosshair {
      position: fixed; top: 50%; left: 50%; transform: translate(-50%,-50%);
      pointer-events: none; z-index: 50; width: 20px; height: 20px;
    }
    /* Four arms with a gap in the centre */
    #crosshair::before { content:''; position:absolute; background:rgba(255,255,255,0.9);
      box-shadow: 0 0 2px rgba(0,0,0,0.8);
      width:2px; height:6px; left:9px; top:0; }
    #crosshair::after  { content:''; position:absolute; background:rgba(255,255,255,0.9);
      box-shadow: 0 0 2px rgba(0,0,0,0.8);
      width:2px; height:6px; left:9px; bottom:0; }
    #crosshair-h { position:fixed; top:50%; left:50%; transform:translate(-50%,-50%);
      pointer-events:none; z-index:50; width:20px; height:20px; }
    #crosshair-h::before { content:''; position:absolute; background:rgba(255,255,255,0.9);
      box-shadow: 0 0 2px rgba(0,0,0,0.8);
      height:2px; width:6px; top:9px; left:0; }
    #crosshair-h::after  { content:''; position:absolute; background:rgba(255,255,255,0.9);
      box-shadow: 0 0 2px rgba(0,0,0,0.8);
      height:2px; width:6px; top:9px; right:0; }
    #underwater-tint {
      position:fixed; inset:0; pointer-events:none; z-index:45;
      background: rgba(10,60,160,0.32); display:none;
      backdrop-filter: blur(1px);
    }
    #break-progress-wrap {
      position:fixed; bottom:76px; left:50%; transform:translateX(-50%);
      width:160px; height:6px; background:rgba(0,0,0,0.4); border-radius:3px;
      z-index:51; display:none; overflow:hidden;
    }
    #break-progress-bar {
      height:100%; width:0%; background:#ff4422;
      border-radius:3px; transition: width 0.05s linear;
    }
    #minimap {
      position:fixed; top:12px; right:12px; width:120px; height:120px;
      border:2px solid rgba(255,255,255,0.25); border-radius:6px;
      z-index:51; pointer-events:none; image-rendering:pixelated;
    }
    #hotbar {
      position: fixed; bottom: 16px; left: 50%; transform: translateX(-50%);
      display: flex; gap: 5px; z-index: 50; pointer-events: none;
    }
    .hslot {
      width: 50px; height: 50px; border: 1.5px solid rgba(255,255,255,0.18);
      border-radius: 8px; background: rgba(15,18,22,0.55); display: flex;
      flex-direction: column; align-items: center; justify-content: center;
      font-size: 0.48rem; color: #cfd6db; gap: 3px; backdrop-filter: blur(2px);
    }
    .hslot.active { border-color: rgba(255,255,255,0.9); background: rgba(30,34,40,0.75); }
    .hslot .swatch { width: 24px; height: 24px; border-radius: 5px; border: 1px solid rgba(0,0,0,0.35); }
    #hud-info {
      position: fixed; top: 12px; left: 12px; z-index: 50;
      color: rgba(255,255,255,0.85); font-size: 0.75rem; line-height: 1.7;
      background: rgba(10,14,20,0.35); border: 1px solid rgba(255,255,255,0.1);
      border-radius: 8px; padding: 8px 12px;
      pointer-events: none;
    }
    #block-tooltip {
      position: fixed; bottom: 76px; left: 50%; transform: translateX(-50%);
      background: rgba(10,14,20,0.55); border: 1px solid rgba(255,255,255,0.12);
      border-radius: 6px; padding: 4px 12px; color: #fff; font-size: 0.75rem;
      pointer-events: none; z-index: 50;
    }
  `;
  document.head.appendChild(style);

  const link = document.createElement('link');
  link.rel = 'stylesheet';
  link.href = 'https://fonts.googleapis.com/css2?family=Inter:wght@400;600;900&family=VT323&display=swap';
  document.head.appendChild(link);

  overlay = document.createElement('div');
  overlay.id = 'overlay';
  overlay.innerHTML = `
    <div class="mc-title-container">
      <canvas id="mc-title-canvas"></canvas>
      <div class="mc-splash">No creepers, we promise!</div>
    </div>
    <div class="mc-btn" id="btn-singleplayer">Singleplayer</div>
    <div class="mc-btn mc-btn-soon" id="btn-multiplayer">Multiplayer<span class="soon-badge">⭐ COMING SOON</span></div>
    <div class="mc-btn mc-btn-soon" id="btn-realms">WagaCraft Realms<span class="soon-badge">⭐ COMING SOON</span></div>
    <div class="mc-btn-row">
      <div class="mc-btn mc-btn-small" id="btn-lang">🌐</div>
      <div class="mc-btn mc-btn-half" id="btn-options">Options...</div>
      <div class="mc-btn mc-btn-half" id="btn-quit">Quit Game</div>
      <div class="mc-btn mc-btn-small" id="btn-skin">🧍</div>
    </div>
  `;
  document.body.appendChild(overlay);

  // Build the Minecraft-style logo on canvas
  function buildMinecraftTitle() {
    const canvas = document.getElementById('mc-title-canvas');
    const SCALE = 6; // pixels per "block pixel"
    const FONT_SIZE = 90;
    const text = 'WAGACRAFT';

    // Use an offscreen canvas to measure and render
    const tmp = document.createElement('canvas');
    tmp.width = 1200; tmp.height = 120;
    const ctx = tmp.getContext('2d');
    ctx.font = `900 ${FONT_SIZE}px 'Inter', sans-serif`;
    const w = ctx.measureText(text).width + 20;
    const h = FONT_SIZE + 30;

    canvas.width = w + 10;
    canvas.height = h + 10;
    const c = canvas.getContext('2d');
    canvas.style.width = (w + 10) + 'px';
    canvas.style.height = (h + 10) + 'px';

    c.font = `900 ${FONT_SIZE}px 'Inter', sans-serif`;
    c.textBaseline = 'top';
    const tx = 5, ty = 5;

    // 3D extrusion shadow layers (dark, going down-right)
    for (let i = 8; i >= 1; i--) {
      c.fillStyle = `rgb(${20+i*4},${10+i*2},${10+i*2})`;
      c.fillText(text, tx + i, ty + i);
    }

    // Main letter body — stone grey
    c.fillStyle = '#8b8b8b';
    c.fillText(text, tx, ty);

    // Clip to letter shape and draw highlights/texture
    c.save();
    c.globalCompositeOperation = 'source-atop';

    // Top highlight band (lighter)
    const grad = c.createLinearGradient(0, ty, 0, ty + FONT_SIZE);
    grad.addColorStop(0,   'rgba(255,255,255,0.45)');
    grad.addColorStop(0.35,'rgba(255,255,255,0.1)');
    grad.addColorStop(0.36,'rgba(0,0,0,0.0)');
    grad.addColorStop(1,   'rgba(0,0,0,0.35)');
    c.fillStyle = grad;
    c.fillRect(0, 0, canvas.width, canvas.height);

    // Pixel noise texture
    const imgd = c.getImageData(0, 0, canvas.width, canvas.height);
    const d = imgd.data;
    for (let py = 0; py < canvas.height; py++) {
      for (let px = 0; px < canvas.width; px++) {
        const idx = (py * canvas.width + px) * 4;
        if (d[idx+3] > 10) {
          const noise = (Math.random() - 0.5) * 18;
          d[idx]   = Math.min(255, Math.max(0, d[idx]   + noise));
          d[idx+1] = Math.min(255, Math.max(0, d[idx+1] + noise));
          d[idx+2] = Math.min(255, Math.max(0, d[idx+2] + noise));
        }
      }
    }
    c.putImageData(imgd, 0, 0);
    c.restore();

    // Black outline (stroke)
    c.strokeStyle = '#000';
    c.lineWidth = 5;
    c.lineJoin = 'round';
    c.strokeText(text, tx, ty);

    // Re-draw fill on top of stroke so outline is only outside
    c.fillStyle = '#8b8b8b';
    c.fillText(text, tx, ty);

    // Re-apply gradient on top
    c.save();
    c.globalCompositeOperation = 'multiply';
    c.fillStyle = grad;
    c.fillText(text, tx, ty);
    c.restore();
  }

  // Wait for fonts to load then render
  document.fonts.ready.then(() => buildMinecraftTitle());

  // Toast helper
  const toast = document.createElement('div');
  toast.id = 'mc-toast';
  document.body.appendChild(toast);
  let toastTimer;
  function showToast(msg) {
    toast.textContent = msg;
    toast.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toast.classList.remove('show'), 2800);
  }

  // Options panel
  const optPanel = document.createElement('div');
  optPanel.id = 'mc-options-panel';
  optPanel.innerHTML = `
    <h2>Options</h2>
    <div class="mc-opt-row"><label>Graphics Quality</label>
      <div class="mc-quality-btns">
        <div class="mc-quality-btn ${currentTier === 'low' ? 'active' : ''}" data-tier="low">Low</div>
        <div class="mc-quality-btn ${currentTier === 'medium' ? 'active' : ''}" data-tier="medium">Medium</div>
        <div class="mc-quality-btn ${currentTier === 'high' ? 'active' : ''}" data-tier="high">High</div>
      </div>
    </div>
    <div class="mc-opt-row"><label>Music Volume</label><span id="lbl-music">70%</span><input type="range" min="0" max="100" value="70" id="opt-music"></div>
    <div class="mc-opt-row"><label>Sound Volume</label><span id="lbl-sound">100%</span><input type="range" min="0" max="100" value="100" id="opt-sound"></div>
    <div class="mc-opt-row"><label>Render Distance</label><span id="lbl-render">4 chunks</span><input type="range" min="2" max="12" value="4" id="opt-render"></div>
    <div class="mc-opt-row"><label>FOV</label><span id="lbl-fov">75°</span><input type="range" min="60" max="110" value="75" id="opt-fov"></div>
    <div class="mc-btn mc-opt-back" id="btn-opt-back">Done</div>
  `;
  document.body.appendChild(optPanel);

  // Wire quality buttons
  optPanel.querySelectorAll('.mc-quality-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      optPanel.querySelectorAll('.mc-quality-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      applyQualityPreset(btn.dataset.tier);
      // Update render distance slider to match new preset
      const { QUALITY_PRESETS } = window._waga_perf || {};
    });
  });

  // Wire sliders to live game settings
  optPanel.querySelector('#opt-fov').addEventListener('input', e => {
    const v = parseInt(e.target.value);
    gameSettings.fov = v;
    optPanel.querySelector('#lbl-fov').textContent = v + '°';
  });
  optPanel.querySelector('#opt-render').addEventListener('input', e => {
    const v = parseInt(e.target.value);
    gameSettings.renderDistance = v;
    optPanel.querySelector('#lbl-render').textContent = v + ' chunks';
  });
  optPanel.querySelector('#opt-music').addEventListener('input', e => {
    optPanel.querySelector('#lbl-music').textContent = e.target.value + '%';
  });
  optPanel.querySelector('#opt-sound').addEventListener('input', e => {
    optPanel.querySelector('#lbl-sound').textContent = e.target.value + '%';
  });

  // Wire up Singleplayer to start the game
  overlay.querySelector('#btn-singleplayer').addEventListener('click', () => {
    const canvas = document.getElementById('canvas') || document.querySelector('canvas');
    if (canvas) canvas.click();
    else document.body.click();
  });

  // Coming Soon buttons
  overlay.querySelector('#btn-multiplayer').addEventListener('click', () => showToast('⚡ Multiplayer is coming soon!'));
  overlay.querySelector('#btn-realms').addEventListener('click', () => showToast('🏰 WagaCraft Realms coming soon!'));
  overlay.querySelector('#btn-lang').addEventListener('click', () => showToast('🌐 Language: English (US)'));
  overlay.querySelector('#btn-skin').addEventListener('click', () => showToast('🧍 Skin editor coming soon!'));

  // Options panel
  overlay.querySelector('#btn-options').addEventListener('click', () => {
    optPanel.style.display = 'flex';
  });
  optPanel.querySelector('#btn-opt-back').addEventListener('click', () => {
    optPanel.style.display = 'none';
  });

  // Quit Game
  overlay.querySelector('#btn-quit').addEventListener('click', () => {
    showToast('Thanks for playing WagaCraft! 👋');
    setTimeout(() => window.close(), 1500);
  });

  const crosshair = document.createElement('div');
  crosshair.id = 'crosshair';
  document.body.appendChild(crosshair);
  const crosshairH = document.createElement('div');
  crosshairH.id = 'crosshair-h';
  document.body.appendChild(crosshairH);

  const underwaterTint = document.createElement('div');
  underwaterTint.id = 'underwater-tint';
  document.body.appendChild(underwaterTint);

  const breakWrap = document.createElement('div');
  breakWrap.id = 'break-progress-wrap';
  breakWrap.innerHTML = '<div id="break-progress-bar"></div>';
  document.body.appendChild(breakWrap);

  const minimap = document.createElement('canvas');
  minimap.id = 'minimap';
  minimap.width = 60; minimap.height = 60;
  document.body.appendChild(minimap);

  hotbarEl = document.createElement('div');
  hotbarEl.id = 'hotbar';
  document.body.appendChild(hotbarEl);

  hudInfo = document.createElement('div');
  hudInfo.id = 'hud-info';
  document.body.appendChild(hudInfo);

  blockTooltip = document.createElement('div');
  blockTooltip.id = 'block-tooltip';
  document.body.appendChild(blockTooltip);
}

function toHex(c) { return '#' + c.toString(16).padStart(6, '0'); }

export function updateHotbarUI(hotbar, selectedSlot) {
  hotbarEl.innerHTML = '';
  hotbar.forEach((blockId, i) => {
    const slot = document.createElement('div');
    slot.className = 'hslot' + (i === selectedSlot ? ' active' : '');
    const col = BLOCK_SWATCH[blockId] ?? 0x888888;
    slot.innerHTML = `<div class="swatch" style="background:${toHex(col)}"></div><span>${BLOCK_NAMES[blockId]}</span>`;
    hotbarEl.appendChild(slot);
  });
  blockTooltip.textContent = BLOCK_NAMES[hotbar[selectedSlot]];
}

export function updateBlockInfo(player, hotbar, selectedSlot) {
  const p = player.pos;
  hudInfo.innerHTML = `X: ${p.x.toFixed(1)}&nbsp;&nbsp;Y: ${p.y.toFixed(1)}&nbsp;&nbsp;Z: ${p.z.toFixed(1)}<br>Selected: ${BLOCK_NAMES[hotbar[selectedSlot]]}`;
}

export function setOverlayVisible(visible) {
  overlay.style.display = visible ? 'flex' : 'none';
}

export function setUnderwaterTint(active) {
  const el = document.getElementById('underwater-tint');
  if (el) el.style.display = active ? 'block' : 'none';
}

export function setBreakProgress(progress) {
  // progress: 0..1, or -1 to hide
  const wrap = document.getElementById('break-progress-wrap');
  const bar  = document.getElementById('break-progress-bar');
  if (!wrap || !bar) return;
  if (progress < 0) { wrap.style.display = 'none'; return; }
  wrap.style.display = 'block';
  bar.style.width = (progress * 100).toFixed(1) + '%';
}

let _minimapCtx = null;
let _minimapGetBlock = null;
let _minimapGetHeight = null;
let _minimapSWATCH = null;

export function initMinimap(getBlockFn, getHeightFn, SWATCH) {
  const canvas = document.getElementById('minimap');
  if (!canvas) return;
  _minimapCtx = canvas.getContext('2d');
  _minimapGetBlock = getBlockFn;
  _minimapGetHeight = getHeightFn;
  _minimapSWATCH = SWATCH;
}

export function updateMinimap(playerX, playerZ, BLOCKS_REF) {
  if (!_minimapCtx) return;
  const ctx = _minimapCtx;
  const SIZE = 60;
  const HALF = SIZE >> 1;
  const RANGE = 30; // world blocks shown = SIZE*2
  const imgData = ctx.createImageData(SIZE, SIZE);
  const px = Math.floor(playerX), pz = Math.floor(playerZ);

  for (let dy = 0; dy < SIZE; dy++) {
    for (let dx = 0; dx < SIZE; dx++) {
      const wx = px + (dx - HALF) * 2;
      const wz = pz + (dy - HALF) * 2;
      const h  = _minimapGetHeight(wx, wz);
      const b  = _minimapGetBlock(wx, h - 1, wz);
      const swatch = _minimapSWATCH[b] ?? 0x333333;
      const r = (swatch >> 16) & 0xff;
      const g = (swatch >>  8) & 0xff;
      const bv= (swatch)       & 0xff;
      const idx = (dy * SIZE + dx) * 4;
      imgData.data[idx]   = r;
      imgData.data[idx+1] = g;
      imgData.data[idx+2] = bv;
      imgData.data[idx+3] = 220;
    }
  }
  // Player dot
  const mid = (HALF * SIZE + HALF) * 4;
  imgData.data[mid] = 255; imgData.data[mid+1] = 255;
  imgData.data[mid+2] = 255; imgData.data[mid+3] = 255;

  ctx.putImageData(imgData, 0, 0);
}