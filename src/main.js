import * as THREE from 'three';
import { createWorld } from './world.js';
import { createOsmWorld } from './osm_world.js';
import { createCar } from './car.js';
import { createWeather } from './weather.js';
import { createEnvironment } from './environment.js';
import { createAudio } from './audio.js';
import { createMissionManager } from './missions.js';
import { createTraffic } from './traffic.js';
import { createModes } from './modes.js';
import { buildRoadGraph } from './roadgraph.js';
import { createPostFX } from './graphics.js';

const params = new URLSearchParams(window.location.search);
const mapMode = params.get('map') === 'coastal' ? 'coastal' : 'osm';

// Graphics: ONLY Low / High. Low ekebare low, High ekebare high, no Medium.
// Saved 'medium' (older builds) migrates to High; ?graphics=low|high overrides.
const GRAPHICS_KEY = 'hd3d_graphics';
let graphicsQuality = params.get('graphics') || localStorage.getItem(GRAPHICS_KEY) || 'high';
if (graphicsQuality !== 'low') graphicsQuality = 'high';
localStorage.setItem(GRAPHICS_KEY, graphicsQuality);
let postFX = null;

const canvas = document.getElementById('game-canvas');
const startOverlay = document.getElementById('start-overlay');
const startBtn = document.getElementById('start-btn');
const exitBtn = document.getElementById('exit-btn');
const fullscreenBtn = document.getElementById('fullscreen-btn');
const hudCamBtn = document.getElementById('hud-cam-btn');
const hudTaxiBtn = document.getElementById('hud-taxi-btn');
const playCountEl = document.getElementById('play-count');
const drivingActions = document.getElementById('driving-actions');
const speedPill = document.getElementById('speed-pill');
const speedValueEl = document.getElementById('speed-value');
const fuelValueEl = document.getElementById('fuel-value');
const walletValueEl = document.getElementById('wallet-value');
const menuWalletEl = document.getElementById('menu-wallet');
const missionPill = document.getElementById('mission-pill');
const missionPhaseEl = document.getElementById('mission-phase');
const missionTargetEl = document.getElementById('mission-target');
const missionDistEl = document.getElementById('mission-dist');
const minimapCanvas = document.getElementById('minimap-canvas');
const minimapCtx = minimapCanvas.getContext('2d');
const touchControls = document.getElementById('touch-controls');

const renderer = new THREE.WebGLRenderer({
  canvas,
  antialias: graphicsQuality === 'high',
  powerPreference: graphicsQuality === 'high' ? 'high-performance' : 'low-power',
});
renderer.setPixelRatio(graphicsQuality === 'low' ? 1 : Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = graphicsQuality === 'high';
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = graphicsQuality === 'high' ? 1.12 : 1.04;

const scene = new THREE.Scene();

const camera = new THREE.PerspectiveCamera(
  62,
  window.innerWidth / window.innerHeight,
  0.3,
  3000
);

const loadingScreen = document.getElementById('loading-screen');
const loadingBarFill = document.getElementById('loading-bar-fill');
const loadingPct = document.getElementById('loading-pct');
const loadingStatus = document.getElementById('loading-status');

function setLoadProgress(pct, text) {
  if (loadingBarFill) loadingBarFill.style.width = `${pct}%`;
  if (loadingPct) loadingPct.textContent = `${pct}%`;
  if (loadingStatus && text) loadingStatus.textContent = text;
}

setLoadProgress(28, 'Loading Local Map & Roads...');

// Create the player car FIRST: its procedural body is visible/drivable
// immediately and the GLB model starts loading in parallel with the
// (heavy) world build, instead of only after the world is done — that
// ordering was why the own car appeared very late.
const car = createCar(scene, mapMode === 'osm' ? { flatWorld: true } : {});

// Build selected World (Real OSM Area vs Coastal Hills), Weather & Environment
const world = mapMode === 'osm' ? await createOsmWorld(scene) : createWorld(scene);
if (mapMode === 'osm') car.setSpawnPoint(world.spawnPoint);
setLoadProgress(68, 'Preparing BMW i8 & 3D World...');
const weather = createWeather(scene);
const env = createEnvironment(scene, world, weather, car, renderer);
const audio = createAudio();
const missions = mapMode === 'osm' ? createMissionManager(scene, world.landmarks, world.roadSegments) : null;
const roadGraph = mapMode === 'osm' ? buildRoadGraph(world.roadSegments, world.trunkPaths) : null;
const traffic = mapMode === 'osm' ? createTraffic(scene, world.trunkPaths, roadGraph) : null;
const modes = mapMode === 'osm'
  ? createModes(scene, world, roadGraph, car, {
      onReward: (tk) => { if (missions) missions.addTk(tk); },
      onCheckpoint: () => audio.playCashChime(),
      onFinish: (result) => { audio.stopSiren(); showResult(result); },
    })
  : null;
window.__game = { car, modes, world, audio, get activeMode() { return activeMode; } };
if (world.setGraphicsQuality) world.setGraphicsQuality(graphicsQuality, world.spawnPoint);
env.setGraphicsQuality(graphicsQuality);
weather.setGraphicsQuality(graphicsQuality);
car.setGraphicsQuality(graphicsQuality);
createPostFX(renderer, scene, camera).then((fx) => {
  postFX = fx;
  if (postFX) {
    postFX.setSize(window.innerWidth, window.innerHeight, renderer.getPixelRatio());
  }
  window.__gfx = { quality: graphicsQuality, bloom: Boolean(postFX) && graphicsQuality === 'high', renderer };
});

setLoadProgress(92, 'Starting Engine & Shaders...');
renderer.render(scene, camera);
setLoadProgress(100, 'Ready to Drive!');
if (loadingScreen) {
  setTimeout(() => {
    loadingScreen.classList.add('fade-out');
    setTimeout(() => loadingScreen.classList.add('hidden'), 460);
  }, 180);
}

// Garage Upgrades persisted in localStorage
const UPGRADES_KEY = 'hd3d_upgrades';
let unlockedUpgrades = {};
try {
  unlockedUpgrades = JSON.parse(localStorage.getItem(UPGRADES_KEY) || '{}');
} catch {
  unlockedUpgrades = {};
}

function applyUpgradesToCar() {
  car.state.hasEngineTune = Boolean(unlockedUpgrades.engine);
  car.state.hasNitro = Boolean(unlockedUpgrades.nitro);
  car.state.hasEcoTank = Boolean(unlockedUpgrades.eco);
  const w = missions ? missions.walletTk : Number(localStorage.getItem('hd3d_wallet_tk') || '0');
  menuWalletEl.textContent = `৳${w}`;
  walletValueEl.textContent = `৳${w}`;
  document.querySelectorAll('#upgrade-controls [data-upgrade]').forEach((btn) => {
    const key = btn.dataset.upgrade;
    if (unlockedUpgrades[key]) {
      btn.classList.add('owned');
      const names = { engine: 'Engine 280 ✓', nitro: 'Nitro [Shift] ✓', eco: 'Eco Tank 2x ✓' };
      btn.textContent = names[key];
    }
  });
}
applyUpgradesToCar();

// Toast helper
const toastEl = document.getElementById('toast');
let toastTimer = 0;
function showToast(msg) {
  if (!toastEl) return;
  toastEl.textContent = msg;
  toastEl.classList.remove('hidden');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toastEl.classList.add('hidden'), 2600);
}

// Garage unlockable cars (persisted)
const CARS_KEY = 'ld3d_cars';
let carGarage = { owned: { default: true }, selected: 'default' };
try { carGarage = { ...carGarage, ...JSON.parse(localStorage.getItem(CARS_KEY) || '{}') }; } catch {}
function applyCarGarage() {
  if (car.setBodyStyle) car.setBodyStyle(carGarage.selected);
  document.querySelectorAll('#car-controls [data-car]').forEach((btn) => {
    const k = btn.dataset.car;
    btn.classList.toggle('active', carGarage.selected === k);
    btn.classList.toggle('owned', Boolean(carGarage.owned[k]));
    if (carGarage.owned[k] && k !== 'default') btn.textContent = btn.textContent.replace(/\(৳\d+\)/, '✓');
  });
}
applyCarGarage();
document.getElementById('car-controls').addEventListener('click', (e) => {
  const btn = e.target.closest('[data-car]');
  if (!btn) return;
  const k = btn.dataset.car; const cost = Number(btn.dataset.cost);
  if (!carGarage.owned[k]) {
    if (!(missions && missions.spendTk(cost))) { showToast(`৳${cost} লাগবে — wallet-এ টাকা কম`); return; }
    carGarage.owned[k] = true; audio.init(); audio.playCashChime();
    showToast('নতুন গাড়ি unlock হলো! 🚗');
  }
  carGarage.selected = k;
  localStorage.setItem(CARS_KEY, JSON.stringify(carGarage));
  applyCarGarage(); applyUpgradesToCar();
});

// Race route selector
document.getElementById('race-route-controls').addEventListener('click', (e) => {
  const btn = e.target.closest('[data-route]');
  if (!btn) return;
  document.querySelectorAll('#race-route-controls [data-route]').forEach((b) => b.classList.toggle('active', b === btn));
  if (modes && modes.setRaceRoute) modes.setRaceRoute(btn.dataset.route);
  localStorage.setItem('ld3d_race_route', btn.dataset.route);
});
{ const saved = localStorage.getItem('ld3d_race_route');
  if (saved) { const b = document.querySelector(`#race-route-controls [data-route="${saved}"]`); if (b) b.click(); } }

document.getElementById('upgrade-controls').addEventListener('click', (e) => {
  const btn = e.target.closest('[data-upgrade]');
  if (!btn) return;
  const key = btn.dataset.upgrade;
  const cost = Number(btn.dataset.cost);
  if (unlockedUpgrades[key]) return;
  if (missions && missions.spendTk(cost)) {
    unlockedUpgrades[key] = true;
    localStorage.setItem(UPGRADES_KEY, JSON.stringify(unlockedUpgrades));
    audio.init();
    audio.playCashChime();
    applyUpgradesToCar();
  }
});

let isPlaying = false;

// Total Players & Plays Counter via Firebase Realtime Database REST API (with localStorage fallback)
// Paste your Firebase Realtime Database URL below (e.g. 'https://local-drive-3d-default-rtdb.firebaseio.com')
const FIREBASE_DB_URL = 'https://local-drive-3d-default-rtdb.asia-southeast1.firebasedatabase.app';
const UNIQUE_KEY = 'hd3d_unique_counted';
let hasCountedThisSession = false;

async function loadPlayCount() {
  if (FIREBASE_DB_URL) {
    try {
      const res = await fetch(`${FIREBASE_DB_URL.replace(/\/$/, '')}/stats.json`);
      const data = await res.json();
      if (data && typeof data.uniquePlayers === 'number') {
        playCountEl.textContent = `${data.uniquePlayers.toLocaleString()} (${(data.totalPlays || data.uniquePlayers).toLocaleString()} plays)`;
        return;
      }
    } catch {
      // Fallback to local count if offline or unconfigured
    }
  }
  const local = Number(localStorage.getItem('hd3d_plays') || '1');
  playCountEl.textContent = local.toLocaleString();
}
loadPlayCount();

async function incrementPlayCount() {
  if (hasCountedThisSession) return;
  hasCountedThisSession = true;

  const local = Number(localStorage.getItem('hd3d_plays') || '0') + 1;
  localStorage.setItem('hd3d_plays', String(local));

  if (FIREBASE_DB_URL) {
    try {
      const isNewUnique = !localStorage.getItem(UNIQUE_KEY);
      const payload = {
        totalPlays: { '.sv': { increment: 1 } },
      };
      if (isNewUnique) {
        payload.uniquePlayers = { '.sv': { increment: 1 } };
      }

      const res = await fetch(`${FIREBASE_DB_URL.replace(/\/$/, '')}/stats.json`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (isNewUnique && res.ok) {
        localStorage.setItem(UNIQUE_KEY, '1');
      }
      if (data && typeof data.uniquePlayers === 'number') {
        playCountEl.textContent = `${data.uniquePlayers.toLocaleString()} (${(data.totalPlays || data.uniquePlayers).toLocaleString()} plays)`;
        return;
      }
    } catch {
      // Keep local count
    }
  }
  playCountEl.textContent = local.toLocaleString();
}

async function enterLandscapeFullscreen() {
  try {
    if (!document.fullscreenElement) {
      const el = document.documentElement;
      if (el.requestFullscreen) {
        await el.requestFullscreen();
      } else if (el.webkitRequestFullscreen) {
        el.webkitRequestFullscreen();
      }
    }
    if (screen.orientation && screen.orientation.lock) {
      await screen.orientation.lock('landscape').catch(() => {});
    }
  } catch {
    // Ignore unsupported fullscreen/orientation on restricted browsers
  }
}

async function exitToPortraitMode() {
  try {
    if (screen.orientation && screen.orientation.unlock) {
      screen.orientation.unlock();
    }
    if (document.fullscreenElement && document.exitFullscreen) {
      await document.exitFullscreen();
    }
  } catch {
    // Ignore errors
  }
}

// ---- Game modes: Free Ride / Taxi (default) / Police / Race ----
let selectedMode = 'taxi';
let activeMode = 'taxi'; // mode actually being played
const MODE_NOTES = {
  free: 'No mission — just drive around',
  taxi: 'Taxi pick & drop mission',
  police: 'ধাওয়া: catch the criminal on small roads (Real Area)',
  race: 'Checkpoint race on the C&B road to Payra Bridge (Real Area)',
};
const MODE_START_LABEL = {
  free: '▶ Start Free Ride',
  taxi: '▶ Start Taxi',
  police: '▶ Start Police Chase',
  race: '▶ Start Race',
};
const modeNoteEl = document.getElementById('mode-note');
function selectMode(next) {
  selectedMode = next;
  document.querySelectorAll('#mode-controls .mode-card').forEach((b) => {
    b.classList.toggle('active', b.dataset.mode === next);
  });
  if (modeNoteEl) {
    modeNoteEl.textContent = (next === 'police' || next === 'race') && mapMode !== 'osm'
      ? 'Police/Race need Real Area map — switch in Settings'
      : MODE_NOTES[next];
  }
  startBtn.textContent = MODE_START_LABEL[next];
  // Race Route selector belongs to Race mode only — keep the main menu
  // clean for Free/Taxi/Police. The saved route still applies when racing.
  const raceRouteGroup = document.getElementById('race-route-group');
  if (raceRouteGroup) raceRouteGroup.classList.toggle('hidden', next !== 'race');
}
document.getElementById('mode-controls').addEventListener('click', (e) => {
  const btn = e.target.closest('[data-mode]');
  if (btn) selectMode(btn.dataset.mode);
});
selectMode('taxi');

// Settings / Garage panels (same page, no reload, no load cost)
const settingsPanel = document.getElementById('settings-panel');
const garagePanel = document.getElementById('garage-panel');
function togglePanel(panel, btn) {
  const willShow = panel.classList.contains('hidden');
  settingsPanel.classList.add('hidden');
  garagePanel.classList.add('hidden');
  document.getElementById('settings-tab-btn').classList.remove('active');
  document.getElementById('garage-tab-btn').classList.remove('active');
  if (willShow) {
    panel.classList.remove('hidden');
    btn.classList.add('active');
  }
}
document.getElementById('settings-tab-btn').addEventListener('click', (e) => togglePanel(settingsPanel, e.currentTarget));
document.getElementById('garage-tab-btn').addEventListener('click', (e) => togglePanel(garagePanel, e.currentTarget));
document.getElementById('wallet-tab-btn').addEventListener('click', () => {
  applyUpgradesToCar();
  togglePanel(garagePanel, document.getElementById('garage-tab-btn'));
});
const soundBtn = document.getElementById('sound-btn');
if (soundBtn) {
  soundBtn.addEventListener('click', () => {
    audio.init();
    audio.setMuted(!audio.isMuted);
    soundBtn.textContent = audio.isMuted ? '🔇 Sound: OFF' : '🔊 Sound: ON';
    soundBtn.classList.toggle('active', audio.isMuted);
  });
}

// Result banner (race/police finish)
const resultBanner = document.getElementById('result-banner');
function showResult(result) {
  document.getElementById('result-title').textContent = result.title;
  document.getElementById('result-detail').textContent = result.detail;
  resultBanner.classList.remove('hidden');
  applyUpgradesToCar();
}
document.getElementById('result-restart-btn').addEventListener('click', () => {
  resultBanner.classList.add('hidden');
  if (modes) modes.start(selectedMode);
  if (selectedMode === 'police') audio.startSiren();
});
document.getElementById('result-menu-btn').addEventListener('click', () => {
  resultBanner.classList.add('hidden');
  exitBtn.click();
});

startBtn.addEventListener('click', () => {
  audio.init();
  incrementPlayCount();
  isPlaying = true;
  startOverlay.classList.add('hidden');
  resultBanner.classList.add('hidden');
  drivingActions.classList.remove('hidden');
  speedPill.classList.remove('hidden');
  // Apply selected mode. Police/Race are Real Area only.
  let modeToStart = selectedMode;
  if ((modeToStart === 'police' || modeToStart === 'race') && !modes) modeToStart = 'free';
  if (missions) missions.setTaxiEnabled(modeToStart === 'taxi');
  activeMode = modeToStart;
  if (modes) modes.start(modeToStart);
  applySpeedLock();
  if (modeToStart === 'police') audio.startSiren(); else audio.stopSiren();
  if (traffic) traffic.setDensity(modeToStart, graphicsQuality);
  hudTaxiBtn.classList.toggle('hidden', modeToStart !== 'taxi');
  if (missions && modeToStart === 'taxi') missionPill.classList.remove('hidden');
  else if (modeToStart === 'race' || modeToStart === 'police') missionPill.classList.remove('hidden');
  else missionPill.classList.add('hidden');
  if (mapMode === 'osm') minimapCanvas.classList.remove('hidden');
  touchControls.classList.remove('hidden');

  // Auto-enter Landscape Fullscreen on mobile touch devices when starting
  if (window.matchMedia('(pointer: coarse)').matches) {
    enterLandscapeFullscreen();
  }
});

exitBtn.addEventListener('click', () => {
  isPlaying = false;
  audio.stopSiren();
  document.getElementById('criminal-arrow').classList.add('hidden');
  activeMode = 'taxi';
  applySpeedLock();
  if (modes) modes.stop();
  resultBanner.classList.add('hidden');
  applyUpgradesToCar();
  exitToPortraitMode();
  startOverlay.classList.remove('hidden');
  drivingActions.classList.add('hidden');
  speedPill.classList.add('hidden');
  missionPill.classList.add('hidden');
  minimapCanvas.classList.add('hidden');
  touchControls.classList.add('hidden');
  Object.keys(input).forEach((k) => {
    input[k] = false;
  });
});

fullscreenBtn.addEventListener('click', async () => {
  if (!document.fullscreenElement) {
    await enterLandscapeFullscreen();
  } else {
    await exitToPortraitMode();
  }
});

document.addEventListener('fullscreenchange', () => {
  fullscreenBtn.textContent = document.fullscreenElement ? '⛶ Portrait' : '⛶ Land';
});

// Sync Map Toggle UI
document.querySelectorAll('#map-controls .pill-btn').forEach((btn) => {
  btn.classList.toggle('active', btn.dataset.map === mapMode);
});
document.getElementById('map-controls').addEventListener('click', (e) => {
  const btn = e.target.closest('[data-map]');
  if (!btn || btn.dataset.map === mapMode) return;
  const nextUrl = new URL(window.location.href);
  nextUrl.searchParams.set('map', btn.dataset.map);
  window.location.href = nextUrl.toString();
});

const input = {
  up: false,
  down: false,
  left: false,
  right: false,
  space: false,
  nitro: false,
};

const CAMERA_MODES = ['Chase', 'Low', 'Glass'];
let cameraModeIndex = 0;

// 360-degree Drag-to-Look Camera Orbit & Zoom State
let camYawOffset = 0;
let camPitchOffset = 0.28;
let camZoom = 1.0;
let isDraggingCam = false;
let lastPointerX = 0;
let lastPointerY = 0;

canvas.addEventListener('pointerdown', (e) => {
  if (!isPlaying) return;
  isDraggingCam = true;
  lastPointerX = e.clientX;
  lastPointerY = e.clientY;
});

window.addEventListener('pointermove', (e) => {
  if (!isDraggingCam) return;
  const dx = e.clientX - lastPointerX;
  const dy = e.clientY - lastPointerY;
  lastPointerX = e.clientX;
  lastPointerY = e.clientY;
  camYawOffset -= dx * 0.007;
  camPitchOffset = THREE.MathUtils.clamp(camPitchOffset + dy * 0.005, 0.05, 1.15);
});

window.addEventListener('pointerup', () => {
  isDraggingCam = false;
});

canvas.addEventListener(
  'wheel',
  (e) => {
    if (!isPlaying) return;
    e.preventDefault();
    camZoom = THREE.MathUtils.clamp(camZoom + e.deltaY * 0.001, 0.6, 2.2);
  },
  { passive: false }
);

const cameraBtn = document.getElementById('camera-btn');
const lightsBtn = document.getElementById('lights-btn');
const dynamicBtn = document.getElementById('dynamic-btn');
const graphicsBtn = document.getElementById('graphics-btn');

// Graphics Quality toggle: Low <-> High only (no Medium)
function applyGraphicsQuality() {
  const isLow = graphicsQuality === 'low';
  renderer.setPixelRatio(isLow ? 1 : Math.min(window.devicePixelRatio, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.shadowMap.enabled = !isLow;
  renderer.toneMappingExposure = isLow ? 1.04 : 1.12;
  scene.traverse((obj) => {
    if (obj.isMesh) {
      if (obj.userData.castShadowOrig === undefined) obj.userData.castShadowOrig = obj.castShadow;
      obj.castShadow = isLow ? false : obj.userData.castShadowOrig;
    }
    const mats = obj.material ? (Array.isArray(obj.material) ? obj.material : [obj.material]) : [];
    mats.forEach((mat) => { mat.needsUpdate = true; });
  });
  if (world.setGraphicsQuality) world.setGraphicsQuality(graphicsQuality, car.mesh.position);
  env.setGraphicsQuality(graphicsQuality);
  weather.setGraphicsQuality(graphicsQuality);
  car.setGraphicsQuality(graphicsQuality);
  if (traffic) traffic.setDensity(selectedMode, graphicsQuality);
  if (postFX) postFX.setSize(window.innerWidth, window.innerHeight, renderer.getPixelRatio());
  if (graphicsBtn) {
    graphicsBtn.textContent = isLow ? 'Graphics: Low' : 'Graphics: High';
    graphicsBtn.classList.toggle('active', isLow);
  }
  window.__gfx = { quality: graphicsQuality, bloom: Boolean(postFX) && !isLow, renderer };
}
applyGraphicsQuality();

if (graphicsBtn) {
  graphicsBtn.addEventListener('click', () => {
    graphicsQuality = graphicsQuality === 'low' ? 'high' : 'low';
    localStorage.setItem(GRAPHICS_KEY, graphicsQuality);
    applyGraphicsQuality();
  });
}

// Auto (Dynamic) Time & Weather: primary default mode (cycles while driving)
let dynamicMode = true;
const TIME_CYCLE = ['morning', 'day', 'evening', 'night'];
const SEASON_POOL = ['summer', 'rainy', 'autumn', 'winter'];
let currentTimeKey = 'day';
let currentSeasonKey = 'summer';
let dynamicTimeTimer = 0;
let dynamicSeasonTimer = 0;

function syncTimeUI(tKey) {
  currentTimeKey = tKey;
  document.querySelectorAll('#time-controls .pill-btn').forEach((b) => {
    b.classList.toggle('active', !dynamicMode && b.dataset.time === tKey);
  });
  env.setTime(tKey);
}

function syncSeasonUI(sKey) {
  currentSeasonKey = sKey;
  document.querySelectorAll('#season-controls .pill-btn').forEach((b) => {
    b.classList.toggle('active', !dynamicMode && b.dataset.season === sKey);
  });
  env.setSeason(sKey);
}

function setDynamicMode(enabled) {
  dynamicMode = enabled;
  if (dynamicBtn) {
    dynamicBtn.textContent = enabled ? '🔄 Dynamic: ON' : '🔄 Dynamic: OFF';
    dynamicBtn.classList.toggle('active', enabled);
  }
  document.querySelectorAll('#time-controls .pill-btn').forEach((b) => {
    b.classList.toggle('active', !enabled && b.dataset.time === currentTimeKey);
  });
  document.querySelectorAll('#season-controls .pill-btn').forEach((b) => {
    b.classList.toggle('active', !enabled && b.dataset.season === currentSeasonKey);
  });
}

if (dynamicBtn) {
  dynamicBtn.addEventListener('click', () => {
    setDynamicMode(!dynamicMode);
  });
}

document.getElementById('time-controls').addEventListener('click', (e) => {
  const btn = e.target.closest('[data-time]');
  if (!btn) return;
  setDynamicMode(false);
  syncTimeUI(btn.dataset.time);
});

document.getElementById('season-controls').addEventListener('click', (e) => {
  const btn = e.target.closest('[data-season]');
  if (!btn) return;
  setDynamicMode(false);
  syncSeasonUI(btn.dataset.season);
});

document.getElementById('color-controls').addEventListener('click', (e) => {
  const btn = e.target.closest('[data-color]');
  if (!btn) return;
  document.querySelectorAll('#color-controls .swatch').forEach((b) => b.classList.remove('active'));
  btn.classList.add('active');
  car.setPaintColor(btn.dataset.color);
});

function cycleCamera() {
  cameraModeIndex = (cameraModeIndex + 1) % CAMERA_MODES.length;
  camYawOffset = 0;
  camZoom = 1.0;
  const label = CAMERA_MODES[cameraModeIndex];
  cameraBtn.textContent = `Cam: ${label} (C)`;
  hudCamBtn.textContent = `📷 ${label}`;
}

function cycleLights() {
  const order = ['auto', 'on', 'off'];
  const next = order[(order.indexOf(car.state.lightsMode) + 1) % order.length];
  car.state.lightsMode = next;
  const label = next.charAt(0).toUpperCase() + next.slice(1);
  lightsBtn.textContent = `Lights: ${label} (L)`;
}

if (missions) {
  hudTaxiBtn.addEventListener('click', () => {
    const next = !missions.taxiEnabled;
    missions.setTaxiEnabled(next);
    hudTaxiBtn.textContent = next ? '🚕 Taxi: ON' : '🚕 Taxi: OFF';
    missionPill.classList.toggle('hidden', !next);
  });
} else {
  hudTaxiBtn.classList.add('hidden');
}

cameraBtn.addEventListener('click', cycleCamera);
hudCamBtn.addEventListener('click', cycleCamera);
lightsBtn.addEventListener('click', cycleLights);

window.addEventListener('keydown', (e) => {
  if (!isPlaying) return;
  switch (e.code) {
    case 'KeyW':
    case 'ArrowUp':
      input.up = true;
      break;
    case 'KeyS':
    case 'ArrowDown':
      input.down = true;
      break;
    case 'KeyA':
    case 'ArrowLeft':
      input.left = true;
      break;
    case 'KeyD':
    case 'ArrowRight':
      input.right = true;
      break;
    case 'Space':
      input.space = true;
      break;
    case 'KeyC':
      cycleCamera();
      break;
    case 'KeyL':
      cycleLights();
      break;
    case 'KeyR':
      car.resetPosition();
      break;
    case 'KeyH':
      audio.playHorn();
      break;
    case 'KeyM':
      audio.setMuted(!audio.isMuted);
      break;
    case 'KeyX':
      toggle2xSpeed();
      break;
    case 'ShiftLeft':
    case 'ShiftRight':
    case 'KeyN':
      input.nitro = true;
      break;
  }
});

window.addEventListener('keyup', (e) => {
  switch (e.code) {
    case 'ShiftLeft':
    case 'ShiftRight':
    case 'KeyN':
      input.nitro = false;
      break;
    case 'KeyW':
    case 'ArrowUp':
      input.up = false;
      break;
    case 'KeyS':
    case 'ArrowDown':
      input.down = false;
      break;
    case 'KeyA':
    case 'ArrowLeft':
      input.left = false;
      break;
    case 'KeyD':
    case 'ArrowRight':
      input.right = false;
      break;
    case 'Space':
      input.space = false;
      break;
  }
});

const speed2xBtn = document.getElementById('speed-2x-btn');
const hud2xBtn = document.getElementById('hud-2x-btn');
// Speed limiter cycle: 0.5X (narrow roads) -> 1X -> 2X -> 0.5X ...
// Caps only the player's top speed; timers/traffic run at normal time.
const SPEED_FACTORS = [0.5, 1, 2];
function setSpeedFactor(f) {
  car.state.speedFactor = f;
  car.state.is2xSpeed = f >= 2;
  const label = `${f}x`;
  if (speed2xBtn) {
    speed2xBtn.textContent = label;
    speed2xBtn.classList.toggle('active', f !== 1);
  }
  if (hud2xBtn) {
    hud2xBtn.textContent = `⚡ ${label}`;
    hud2xBtn.classList.toggle('active', f !== 1);
  }
}
// Race mode: speed button disabled, forced 1x (fair race).
// Free Ride / Taxi / Police keep 0.5x/1x/2x cycling.
function applySpeedLock() {
  const locked = activeMode === 'race';
  if (locked) setSpeedFactor(1);
  if (speed2xBtn) speed2xBtn.disabled = locked;
  if (hud2xBtn) hud2xBtn.disabled = locked;
}
function toggle2xSpeed() {
  if (activeMode === 'race') return;
  const idx = SPEED_FACTORS.indexOf(car.state.speedFactor || 1);
  setSpeedFactor(SPEED_FACTORS[(idx + 1) % SPEED_FACTORS.length]);
}
if (speed2xBtn) {
  speed2xBtn.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    toggle2xSpeed();
  });
}
if (hud2xBtn) {
  hud2xBtn.addEventListener('click', () => {
    toggle2xSpeed();
    hud2xBtn.blur();
  });
}

document.querySelectorAll('.touch-btn').forEach((btn) => {
  const key = btn.dataset.key;
  const setKey = (val) => {
    input[key] = val;
  };
  btn.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    setKey(true);
  });
  btn.addEventListener('pointerup', () => setKey(false));
  btn.addEventListener('pointercancel', () => setKey(false));
  btn.addEventListener('pointerleave', () => setKey(false));
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  if (postFX) postFX.setSize(window.innerWidth, window.innerHeight, renderer.getPixelRatio());
});

let isPaused = document.hidden;
function pauseForBackground() {
  isPaused = true;
  Object.keys(input).forEach((k) => {
    input[k] = false;
  });
  if (audio.suspend) audio.suspend();
}

document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    pauseForBackground();
  } else {
    isPaused = false;
    if (isPlaying && audio.resume) audio.resume();
    lastTime = performance.now();
    requestAnimationFrame(animate);
  }
});
window.addEventListener('pagehide', pauseForBackground);
window.addEventListener('blur', pauseForBackground);
window.addEventListener('focus', () => {
  if (!document.hidden && isPlaying && audio.resume) audio.resume();
});

const camTargetPos = new THREE.Vector3();
const camLookAt = new THREE.Vector3();
const smoothedLookAt = new THREE.Vector3();
let hasInitCam = false;

function updateCamera(dt, carPos, heading) {
  // GTA-style auto-recentering behind the car when Gas or Brake is pressed
  if (!isDraggingCam && (input.up || input.down)) {
    const recenterAlpha = 1 - Math.exp(-3.2 * dt);
    camYawOffset = THREE.MathUtils.lerp(camYawOffset, 0, recenterAlpha);
    camPitchOffset = THREE.MathUtils.lerp(camPitchOffset, 0.28, recenterAlpha);
  }

  const mode = CAMERA_MODES[cameraModeIndex];
  const viewYaw = heading + camYawOffset;
  const sinH = Math.sin(viewYaw);
  const cosH = Math.cos(viewYaw);
  const isCompactView = window.innerHeight < 540 || window.innerWidth < 768;

  // Frame-rate independent exponential damping eliminates micro-jitter / shaking
  const posAlpha = 1 - Math.exp(-(isDraggingCam ? 18 : 8) * dt);
  const lookAlpha = 1 - Math.exp(-10 * dt);

  if (mode === 'Chase') {
    const dist = (isCompactView ? 7.6 : 9.6) * camZoom;
    const height = (isCompactView ? 1.8 : 2.1) + Math.sin(camPitchOffset) * (isCompactView ? 4.8 : 6.8) * camZoom;
    camTargetPos.set(carPos.x - sinH * dist, carPos.y + height, carPos.z - cosH * dist);
    camLookAt.set(carPos.x + sinH * 4, carPos.y + 1.3, carPos.z + cosH * 4);
    if (!hasInitCam) {
      camera.position.copy(camTargetPos);
      smoothedLookAt.copy(camLookAt);
      hasInitCam = true;
    } else {
      camera.position.lerp(camTargetPos, posAlpha);
      smoothedLookAt.lerp(camLookAt, lookAlpha);
    }
  } else if (mode === 'Low') {
    const dist = (isCompactView ? 5.8 : 6.8) * camZoom;
    camTargetPos.set(carPos.x - sinH * dist, carPos.y + 1.85, carPos.z - cosH * dist);
    camLookAt.set(carPos.x + sinH * 6, carPos.y + 1.1, carPos.z + cosH * 6);
    camera.position.lerp(camTargetPos, posAlpha);
    smoothedLookAt.lerp(camLookAt, lookAlpha);
  } else {
    // Exterior Windshield / Hood Glass View (outside front glass over sculpted hood)
    const carSin = Math.sin(heading);
    const carCos = Math.cos(heading);
    camTargetPos.set(carPos.x + carSin * 0.42, carPos.y + 1.48, carPos.z + carCos * 0.42);
    camLookAt.set(carPos.x + sinH * 18, carPos.y + 1.15, carPos.z + cosH * 18);
    camera.position.copy(camTargetPos);
    smoothedLookAt.copy(camLookAt);
  }

  camera.lookAt(smoothedLookAt);
}

const criminalArrowEl = document.getElementById('criminal-arrow');
const criminalArrowDistEl = document.getElementById('criminal-arrow-dist');
const _projV = new THREE.Vector3();
function updateCriminalArrow(carPos) {
  if (!modes || selectedMode !== 'police' || (modes.state !== 'running' && modes.state !== 'countdown') || !isPlaying) {
    criminalArrowEl.classList.add('hidden');
    return;
  }
  const cp = modes.criminalPos;
  const dist = Math.round(Math.hypot(cp.x - carPos.x, cp.z - carPos.z));
  _projV.set(cp.x, 4, cp.z).project(camera);
  const behind = _projV.z > 1;
  let nx = _projV.x;
  let ny = _projV.y;
  if (behind) { nx = -nx; ny = -1; }
  const onScreen = !behind && Math.abs(nx) < 0.92 && Math.abs(ny) < 0.85;
  if (onScreen && dist < 220) {
    criminalArrowEl.classList.add('hidden');
    return;
  }
  // Clamp to screen edge, pointing toward the criminal.
  const ex = THREE.MathUtils.clamp(nx, -0.88, 0.88);
  const ey = THREE.MathUtils.clamp(ny, -0.8, 0.8);
  criminalArrowEl.style.left = `${(ex * 0.5 + 0.5) * 100}%`;
  criminalArrowEl.style.top = `${(-ey * 0.5 + 0.5) * 100}%`;
  criminalArrowDistEl.textContent = `${dist}m`;
  criminalArrowEl.classList.remove('hidden');
}

// ---- Full map overlay ----
const fullmapOverlay = document.getElementById('fullmap-overlay');
const fullmapCanvas = document.getElementById('fullmap-canvas');
function drawFullMap() {
  if (mapMode !== 'osm' || !fullmapCanvas) return;
  const ctx = fullmapCanvas.getContext('2d');
  const W = fullmapCanvas.width, H = fullmapCanvas.height;
  // World bounds from roads
  let minX=1e9,maxX=-1e9,minZ=1e9,maxZ=-1e9;
  world.minimapRoads.forEach(({pts})=>pts.forEach(pt=>{minX=Math.min(minX,pt.x);maxX=Math.max(maxX,pt.x);minZ=Math.min(minZ,pt.z);maxZ=Math.max(maxZ,pt.z);}));
  const pad=120; minX-=pad;maxX+=pad;minZ-=pad;maxZ+=pad;
  const sc=Math.min(W/(maxX-minX),H/(maxZ-minZ));
  const ox=(W-(maxX-minX)*sc)/2, oz=(H-(maxZ-minZ)*sc)/2;
  const X=(x)=>ox+(x-minX)*sc, Y=(z)=>oz+(z-minZ)*sc;
  ctx.fillStyle='#166534'; ctx.fillRect(0,0,W,H);
  ctx.strokeStyle='#38bdf8'; ctx.lineWidth=7;
  (world.minimapRivers||[]).forEach(pts=>{ctx.beginPath();pts.forEach((pt,i)=>i?ctx.lineTo(X(pt.x),Y(pt.z)):ctx.moveTo(X(pt.x),Y(pt.z)));ctx.stroke();});
  world.minimapRoads.forEach(({pts,isTrunk})=>{ctx.strokeStyle=isTrunk?'#fbbf24':'rgba(226,232,240,.75)';ctx.lineWidth=isTrunk?3.4:1.4;ctx.beginPath();pts.forEach((pt,i)=>i?ctx.lineTo(X(pt.x),Y(pt.z)):ctx.moveTo(X(pt.x),Y(pt.z)));ctx.stroke();});
  ctx.font='600 15px system-ui'; ctx.textAlign='center';
  (world.landmarks||[]).filter(l=>l.label).forEach(l=>{ctx.fillStyle=l.color||'#fff';ctx.beginPath();ctx.arc(X(l.x),Y(l.z),4,0,7);ctx.fill();
    ctx.fillStyle='rgba(255,255,255,.92)';ctx.fillText(l.missionName||l.label,X(l.x),Y(l.z)-8);});
  (world.fuelStations||[{x:472,z:-2142,name:'Mishu Filling'}]).forEach(f=>{ctx.font='22px system-ui';ctx.fillText('⛽',X(f.x),Y(f.z));ctx.font='600 14px system-ui';ctx.fillStyle='#fde68a';ctx.fillText(f.name||'Fuel',X(f.x),Y(f.z)+20);});
  if (missions && missions.taxiEnabled) { const t=missions.getActiveTarget(); if(t){ctx.fillStyle='#22c55e';ctx.beginPath();ctx.arc(X(t.x),Y(t.z),9,0,7);ctx.fill();ctx.strokeStyle='#facc15';ctx.lineWidth=3;ctx.stroke();} }
  if (modes && selectedMode==='police') { const cp=modes.criminalPos; ctx.fillStyle='#ef4444';ctx.beginPath();ctx.arc(X(cp.x),Y(cp.z),9,0,7);ctx.fill(); }
  if (modes && selectedMode==='race' && modes.checkpointPos) { const kp=modes.checkpointPos; ctx.fillStyle='#f97316';ctx.beginPath();ctx.arc(X(kp.x),Y(kp.z),9,0,7);ctx.fill(); }
  const pp=car.mesh.position;
  ctx.save();ctx.translate(X(pp.x),Y(pp.z));ctx.rotate(-car.state.heading+Math.PI);
  ctx.fillStyle='#2563eb';ctx.beginPath();ctx.moveTo(0,-13);ctx.lineTo(9,10);ctx.lineTo(0,5);ctx.lineTo(-9,10);ctx.closePath();ctx.fill();
  ctx.strokeStyle='#fff';ctx.lineWidth=2.5;ctx.stroke();ctx.restore();
}
if (minimapCanvas) { const openMap = (e) => { e.preventDefault(); e.stopPropagation(); drawFullMap(); fullmapOverlay.classList.remove('hidden'); }; minimapCanvas.addEventListener('click', openMap); minimapCanvas.addEventListener('touchend', openMap, { passive: false }); }
document.getElementById('fullmap-close').addEventListener('click', () => fullmapOverlay.classList.add('hidden'));
fullmapOverlay.addEventListener('click', (e) => { if (e.target === fullmapOverlay) fullmapOverlay.classList.add('hidden'); });

// Off-road factor: distance to nearest road segment (cached, sampled)
let offroadCache = { at: -1, val: 0 };
function computeOffroad(pos) {
  if (mapMode !== 'osm' || !world.roadSegments) return 0;
  if (elapsed - offroadCache.at < 0.25) return offroadCache.val;
  let best = Infinity;
  const segs = world.roadSegments;
  for (let i = 0; i < segs.length; i++) {
    const sg = segs[i];
    const mx = (sg.x1 + sg.x2) / 2, mz = (sg.z1 + sg.z2) / 2;
    if (Math.abs(mx - pos.x) > 60 || Math.abs(mz - pos.z) > 60) continue;
    const dx = sg.x2 - sg.x1, dz = sg.z2 - sg.z1;
    const len2 = dx*dx + dz*dz || 1;
    let t = ((pos.x - sg.x1) * dx + (pos.z - sg.z1) * dz) / len2;
    t = Math.max(0, Math.min(1, t));
    const d = Math.hypot(pos.x - (sg.x1 + dx*t), pos.z - (sg.z1 + dz*t));
    if (d < best) best = d;
    if (best < 4) break;
  }
  const val = best === Infinity ? 1 : Math.max(0, Math.min(1, (best - 6) / 10));
  offroadCache = { at: elapsed, val };
  return val;
}

function drawMinimap(carPos, heading) {
  if (mapMode !== 'osm' || !isPlaying) return;
  const w = minimapCanvas.width;
  const h = minimapCanvas.height;
  const cx = w * 0.5;
  const cy = h * 0.5;
  const scale = 0.08;

  minimapCtx.clearRect(0, 0, w, h);

  const toMapX = (wx) => cx + (wx - carPos.x) * scale;
  const toMapY = (wz) => cy + (wz - carPos.z) * scale;

  const viewR = Math.max(w, h) / scale / 2 + 80;
  const inView = (x, z) => Math.abs(x - carPos.x) < viewR && Math.abs(z - carPos.z) < viewR;
  minimapCtx.strokeStyle = '#38bdf8';
  minimapCtx.lineWidth = 4;
  world.minimapRivers.forEach((pts) => {
    if (!pts.some((p) => inView(p.x, p.z))) return;
    minimapCtx.beginPath();
    pts.forEach((p, idx) => {
      if (idx === 0) minimapCtx.moveTo(toMapX(p.x), toMapY(p.z));
      else minimapCtx.lineTo(toMapX(p.x), toMapY(p.z));
    });
    minimapCtx.stroke();
  });

  if (world.minimapPonds) {
    minimapCtx.fillStyle = '#0284c7';
    world.minimapPonds.forEach((p) => {
      minimapCtx.fillRect(
        toMapX(p.x - p.w * 0.5),
        toMapY(p.z - p.d * 0.5),
        Math.max(3, p.w * scale),
        Math.max(3, p.d * scale)
      );
    });
  }

  world.minimapRoads.forEach(({ pts, isTrunk }) => {
    if (!pts.some((p) => inView(p.x, p.z))) return;
    minimapCtx.strokeStyle = isTrunk ? '#fbbf24' : '#cbd5e1';
    minimapCtx.lineWidth = isTrunk ? 2.5 : 1.3;
    minimapCtx.beginPath();
    pts.forEach((p, idx) => {
      if (idx === 0) minimapCtx.moveTo(toMapX(p.x), toMapY(p.z));
      else minimapCtx.lineTo(toMapX(p.x), toMapY(p.z));
    });
    minimapCtx.stroke();
  });

  if (world.landmarks) {
    world.landmarks.forEach((lm) => {
      if (!inView(lm.x, lm.z)) return;
      minimapCtx.fillStyle = lm.color || '#ffffff';
      minimapCtx.beginPath();
      minimapCtx.arc(toMapX(lm.x), toMapY(lm.z), 2.8, 0, Math.PI * 2);
      minimapCtx.fill();
    });
  }

  // Active Pick & Drop GPS Road Route & Target Pulse on Minimap
  if (missions && missions.taxiEnabled) {
    const route = missions.getActiveRoute();
    if (route && route.length > 0) {
      minimapCtx.strokeStyle = '#22c55e';
      minimapCtx.lineWidth = 3;
      minimapCtx.beginPath();
      minimapCtx.moveTo(cx, cy);
      route.forEach((wp) => {
        minimapCtx.lineTo(toMapX(wp.x), toMapY(wp.z));
      });
      minimapCtx.stroke();
    }

    const t = missions.getActiveTarget();
    minimapCtx.fillStyle = '#22c55e';
    minimapCtx.beginPath();
    minimapCtx.arc(toMapX(t.x), toMapY(t.z), 4.5, 0, Math.PI * 2);
    minimapCtx.fill();
    minimapCtx.strokeStyle = '#facc15';
    minimapCtx.lineWidth = 2;
    minimapCtx.beginPath();
    minimapCtx.arc(toMapX(t.x), toMapY(t.z), 6.5, 0, Math.PI * 2);
    minimapCtx.stroke();
  }

  if (modes && selectedMode === 'police' && (modes.state === 'running' || modes.state === 'countdown')) {
    const cp = modes.criminalPos;
    const pulse = 5 + Math.sin(performance.now() / 160) * 2;
    minimapCtx.strokeStyle = 'rgba(239,68,68,0.55)';
    minimapCtx.lineWidth = 2.5;
    minimapCtx.beginPath();
    minimapCtx.arc(toMapX(cp.x), toMapY(cp.z), pulse + 4, 0, Math.PI * 2);
    minimapCtx.stroke();
    minimapCtx.fillStyle = '#ef4444';
    minimapCtx.beginPath();
    minimapCtx.arc(toMapX(cp.x), toMapY(cp.z), pulse, 0, Math.PI * 2);
    minimapCtx.fill();
    minimapCtx.strokeStyle = '#ffffff';
    minimapCtx.lineWidth = 1.5;
    minimapCtx.stroke();
  }

  if (modes && selectedMode === 'race' && modes.checkpointPos) {
    const kp = modes.checkpointPos;
    minimapCtx.fillStyle = kp.isFinish ? '#22c55e' : '#f97316';
    minimapCtx.beginPath();
    minimapCtx.arc(toMapX(kp.x), toMapY(kp.z), 5.5, 0, Math.PI * 2);
    minimapCtx.fill();
    minimapCtx.strokeStyle = '#ffffff';
    minimapCtx.lineWidth = 2;
    minimapCtx.stroke();
  }

  minimapCtx.save();
  minimapCtx.translate(cx, cy);
  minimapCtx.rotate(-heading + Math.PI);
  minimapCtx.fillStyle = '#2563eb'; // player = blue arrow, white outline
  minimapCtx.beginPath();
  minimapCtx.moveTo(0, -6);
  minimapCtx.lineTo(4.5, 5);
  minimapCtx.lineTo(0, 2.5);
  minimapCtx.lineTo(-4.5, 5);
  minimapCtx.closePath();
  minimapCtx.fill();
  minimapCtx.strokeStyle = '#ffffff';
  minimapCtx.lineWidth = 1.8;
  minimapCtx.stroke();
  minimapCtx.restore();
}

let lastTime = performance.now();
let elapsed = 0;
let lastMinimapAt = -1;
let lastRefuelAt = -99;
let lastFuelWarnAt = -99;
let nearPlaceCache = { name: '', x: Infinity, z: Infinity, at: -1 };
function setText(el, txt) {
  if (el && el.textContent !== txt) el.textContent = txt;
}

function animate(now) {
  if (isPaused) return;
  requestAnimationFrame(animate);

  const dt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;
  elapsed += dt;

  // Auto (Dynamic) Time & Weather cycling while driving
  if (isPlaying && dynamicMode) {
    dynamicTimeTimer += dt;
    dynamicSeasonTimer += dt;
    if (dynamicTimeTimer >= 65) {
      dynamicTimeTimer = 0;
      const nextTime = TIME_CYCLE[(TIME_CYCLE.indexOf(currentTimeKey) + 1) % TIME_CYCLE.length];
      syncTimeUI(nextTime);
    }
    if (dynamicSeasonTimer >= 95) {
      dynamicSeasonTimer = 0;
      const choices = SEASON_POOL.filter((s) => s !== currentSeasonKey);
      const nextSeason = choices[Math.floor(Math.random() * choices.length)];
      syncSeasonUI(nextSeason);
    }
  }

  const trafficObstacles = traffic && isPlaying ? traffic.update(dt, car.mesh.position) : [];
  const modeObstacles = modes ? modes.obstacles() : [];
  const allObstacles = [...world.obstacles, ...trafficObstacles, ...modeObstacles];
  const driveInput = modes && modes.inputLocked
    ? { up: false, down: false, left: false, right: false, space: false, nitro: false }
    : input;
  if (car.setSurface) car.setSurface(computeOffroad(car.mesh.position));
  const carInfo = car.update(dt, driveInput, env.isDark, allObstacles, world.isBlockedByWater);
  if (carInfo.didCollide) audio.playCollision();
  audio.update(carInfo.speedKmh, input.up, carInfo.isBraking, isPlaying, env.currentSeason, carInfo.offroad || 0);
  world.updateWorld(dt, elapsed, carInfo.position);
  if (world.updateGrass) world.updateGrass(carInfo.position.x, carInfo.position.z, graphicsQuality, elapsed);
  env.update(carInfo.position);
  weather.update(dt, carInfo.position, elapsed);
  updateCamera(dt, carInfo.position, carInfo.heading);

  // Refuel at marked fuel stations: cost scales with missing fuel, not punishing
  if (mapMode === 'osm' && isPlaying && car.state.fuel < 92 && elapsed - lastRefuelAt > 4) {
    const stations = world.fuelStations || [{ x: 472, z: -2142, name: 'Mishu Filling Station' }];
    const near = stations.find((f) => Math.hypot(carInfo.position.x - f.x, carInfo.position.z - f.z) < 26);
    if (near && carInfo.speedKmh < 25) {
      lastRefuelAt = elapsed;
      const cost = Math.max(5, Math.round((100 - car.state.fuel) * 0.35));
      if (missions && missions.spendTk(cost)) {
        car.state.fuel = 100; audio.playCashChime();
        showToast(`⛽ ${near.name || 'Fuel'} — full tank ৳${cost}`);
      } else if (car.state.fuel < 15) {
        car.state.fuel = 35; showToast('⛽ Emergency fuel 35% (free)');
      } else showToast(`⛽ Fuel লাগলে ৳${cost} লাগবে`);
    }
  }
  if (isPlaying && carInfo.fuel <= 15 && elapsed - lastFuelWarnAt > 20) {
    lastFuelWarnAt = elapsed; showToast('⚠ Fuel কম! ⛽ station-এ যাও (map-এ দেখো)');
  }

  if (modes && isPlaying && (selectedMode === 'race' || selectedMode === 'police')) {
    const modeInfo = modes.update(dt, carInfo.position, carInfo.speedKmh);
    if (modeInfo) {
      setText(missionPhaseEl, modeInfo.badge);
      missionPhaseEl.classList.toggle('drop', selectedMode === 'police');
      if (selectedMode === 'police' && modeInfo.targetX !== undefined) {
        // Nearest named place, cached: recompute only when criminal moved
        // >25m or 0.5s passed (was a full landmark scan every frame).
        if (
          Math.hypot(modeInfo.targetX - nearPlaceCache.x, modeInfo.targetZ - nearPlaceCache.z) > 25 ||
          elapsed - nearPlaceCache.at > 0.5
        ) {
          let nearName = '';
          let nearD = Infinity;
          (world.landmarks || []).forEach((lm) => {
            if (!lm.label) return;
            const d = Math.hypot(lm.x - modeInfo.targetX, lm.z - modeInfo.targetZ);
            if (d < nearD) { nearD = d; nearName = lm.missionName || lm.label; }
          });
          nearPlaceCache = { name: nearName, x: modeInfo.targetX, z: modeInfo.targetZ, at: elapsed };
        }
        const nearName = nearPlaceCache.name;
        missionTargetEl.textContent = nearName
          ? `অপরাধী: ${nearName}-এর কাছে • ${modeInfo.label}`
          : `অপরাধী • ${modeInfo.label}`;
      } else {
        missionTargetEl.textContent = modeInfo.label;
      }
      setText(missionDistEl, modeInfo.dist ? `${modeInfo.dist}m` : '');
    }
    updateCriminalArrow(carInfo.position);
    if (missions) setText(walletValueEl, `৳${missions.walletTk}`);
  } else if (missions && isPlaying) {
    const mInfo = missions.update(carInfo.position, elapsed, dt, (ev) => {
      if (ev === 'picked_up' || ev === 'dropped_off') audio.playCashChime();
    });
    if (mInfo.enabled) {
      const bonusStr = mInfo.bonusTimeLeft > 0 ? ` | ${mInfo.bonusTimeLeft}s` : '';
      missionPhaseEl.textContent = mInfo.title ? `${mInfo.title} ${mInfo.phaseLabel || ''} (+৳${mInfo.rewardTk}${bonusStr})` : (mInfo.phase === 'pickup' ? 'PICKUP' : `DROP (+৳${mInfo.rewardTk}${bonusStr})`);
      missionPhaseEl.classList.toggle('drop', mInfo.phase === 'dropoff');
      missionTargetEl.textContent = mInfo.label || mInfo.targetLabel;
      missionDistEl.textContent = `${mInfo.distanceM}m`;
    }
    setText(walletValueEl, `৳${mInfo.walletTk}`);
  }
  // Speed feel: FOV widens with speed (stronger on High), vignette deepens
  const speedT = Math.min(1, carInfo.speedKmh / 180);
  const targetFov = 62 + speedT * (graphicsQuality === 'high' ? 5.5 : 3);
  if (Math.abs(camera.fov - targetFov) > 0.05) {
    camera.fov += (targetFov - camera.fov) * (1 - Math.exp(-2.2 * dt));
    camera.updateProjectionMatrix();
  }
  car.setRaining(env.currentSeason === 'rainy');
  if (car.setSeason) car.setSeason(env.currentSeason);
  if (postFX && graphicsQuality === 'high') {
    postFX.setBloom(env.isDark ? 0.7 : env.currentSeason === 'rainy' ? 0.6 : 0.42);
    postFX.setVignette(0.4 + speedT * 0.25);
  }
  if (elapsed - lastMinimapAt > 0.09) {
    lastMinimapAt = elapsed;
    drawMinimap(carInfo.position, carInfo.heading);
  }
  setText(speedValueEl, String(carInfo.speedKmh));
  setText(fuelValueEl, `⛽${carInfo.fuel}%`);
  fuelValueEl.style.color = carInfo.fuel <= 15 ? '#f87171' : '#f8fafc';

  if (postFX && graphicsQuality === 'high') postFX.render();
  else renderer.render(scene, camera);
}

requestAnimationFrame(animate);

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  });
}

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  });
}
