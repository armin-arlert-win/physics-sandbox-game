// Gravity Forge — main game: loop, HUD, challenges, gravity modes, screenshots.
// Boots the world, builds the demo scene, runs a fixed-step simulation and
// checks the three challenges every frame. `?shot=cover|collapse|bridge`
// pre-rolls a scripted scene so screenshots are deterministic.
import { World, mulberry32 } from './physics.js';
import { Particles } from './particles.js';
import { buildDemoScene, buildCollapseScene, buildBridgeScene, layoutFor } from './world.js';
import { drawBackground, drawTerrain, drawBody, drawJoints, drawAim } from './render.js';
import { ToolController } from './tools.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const scoreEl = document.getElementById('score');
const partsEl = document.getElementById('parts');
const gravityEl = document.getElementById('gravityLabel');
const toastEl = document.getElementById('toast');
const bannerEl = document.getElementById('banner');

const params = new URLSearchParams(location.search);
const shotMode = params.get('shot'); // cover | collapse | bridge | null
const seed = Number(params.get('seed') || 7);

const GRAVITIES = [
  { name: 'Earth', value: 900, icon: '🌍' },
  { name: 'Moon', value: 320, icon: '🌙' },
  { name: 'Zero-G', value: 0, icon: '🛰' },
  { name: 'Flip', value: -900, icon: '🙃' },
];

const game = {
  world: null, L: null, particles: new Particles(), tools: null,
  scene: null, score: 0, paused: false, gravityIdx: 0, windOn: false,
  windPhase: 0, done: { sky: false, demo: false, bridge: false },
  demoHit: 0, toastTimer: 0, bannerTimer: 0, time: 0,
};

function resize() {
  const rect = canvas.parentElement.getBoundingClientRect();
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = Math.max(320, Math.round(rect.width * dpr));
  canvas.height = Math.max(320, Math.round(rect.height * dpr));
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  game.viewW = rect.width; game.viewH = rect.height;
}

function showToast(text, ms = 2600) {
  if (game.shotQuiet) return;
  toastEl.textContent = text;
  toastEl.classList.add('show');
  game.toastTimer = ms / 1000;
}
function showBanner(text, ms = 2200) {
  if (game.shotQuiet) return;
  bannerEl.textContent = text;
  bannerEl.classList.add('show');
  game.bannerTimer = ms / 1000;
}
function addScore(n, x, y, label) {
  game.score += n;
  if (x !== undefined) game.particles.popup(x, y, `+${n} ${label || ''}`.trim());
}

function buildScene(mode) {
  game.world = new World(game.viewW, game.viewH);
  game.L = layoutFor(game.viewW, game.viewH);
  game.world.gravity = GRAVITIES[game.gravityIdx].value;
  game.done = { sky: false, demo: false, bridge: false };
  game.demoHit = 0;
  if (mode === 'collapse') game.scene = buildCollapseScene(game.world, game.L, seed);
  else if (mode === 'bridge') game.scene = buildBridgeScene(game.world, game.L, seed);
  else game.scene = buildDemoScene(game.world, game.L, seed);
  document.querySelectorAll('#challenges li').forEach((li) => li.classList.remove('done'));
  document.querySelectorAll('#challenges .chk').forEach((el) => { el.textContent = '○'; });
  document.getElementById('demoCount').textContent = '0/5';
}

function checkChallenges() {
  const { world, L, scene } = game;
  if (!scene) return;
  // 1. Sky Tower — any dynamic body crosses the star line.
  if (!game.done.sky) {
    for (const b of world.bodies) {
      if (!b.isStatic && b.y - b.r < L.starY) {
        game.done.sky = true;
        document.getElementById('ch-sky').classList.add('done');
        document.querySelector('#ch-sky .chk').textContent = '✔';
        addScore(500, b.x, b.y, 'SKY TOWER!');
        game.particles.confetti(b.x, L.starY);
        showBanner('★ SKY TOWER! ★');
        showToast('Sky Tower complete! +500 — build higher, break it, rebuild it.');
        break;
      }
    }
  }
  // 2. Demolition — targets knocked off their perches.
  if (!game.done.demo && scene.targets) {
    let down = 0;
    for (const t of scene.targets) {
      const fell = Math.abs(t.x - t.homeX) > 120 || t.y > L.groundY - 40 || Math.abs(t.angle) > 1.2;
      if (fell) down++;
    }
    if (down !== game.demoHit) {
      if (down > game.demoHit) addScore(100 * (down - game.demoHit));
      game.demoHit = down;
      document.getElementById('demoCount').textContent = `${down}/5`;
    }
    if (down >= 5) {
      game.done.demo = true;
      document.getElementById('ch-demo').classList.add('done');
      document.querySelector('#ch-demo .chk').textContent = '✔';
      addScore(500, L.rightPlatform.x, L.rightPlatform.y - 80, 'DEMOLITION!');
      game.particles.confetti(L.rightPlatform.x, L.rightPlatform.y - 120);
      showBanner('💥 DEMOLITION! 💥');
      showToast('Demolition complete! +500 — all five targets down.');
    }
  }
  // 3. Bridge Gap — a wheel reaches the flag side of the canyon.
  if (!game.done.bridge && scene.wheel) {
    const w = scene.wheel;
    if (w.x > L.flagX - 70 && w.y > L.groundY - 160) {
      game.done.bridge = true;
      document.getElementById('ch-bridge').classList.add('done');
      document.querySelector('#ch-bridge .chk').textContent = '✔';
      addScore(500, w.x, w.y - 40, 'BRIDGE!');
      game.particles.confetti(w.x, w.y - 60);
      showBanner('⚑ BRIDGE CROSSED! ⚑');
      showToast('Bridge Gap complete! +500 — the wheel made it across.');
    }
  }
}

function frame(dt) {
  game.time += dt;
  if (game.toastTimer > 0) {
    game.toastTimer -= dt;
    if (game.toastTimer <= 0) toastEl.classList.remove('show');
  }
  if (game.bannerTimer > 0) {
    game.bannerTimer -= dt;
    if (game.bannerTimer <= 0) bannerEl.classList.remove('show');
  }
  if (!game.paused) {
    if (game.windOn) {
      game.windPhase += dt;
      game.world.wind = Math.sin(game.windPhase * 0.9) * 260;
    } else game.world.wind = 0;
    game.world.step(dt);
    checkChallenges();
  }
  game.particles.update(dt);
  render();
}

function render() {
  const { world, L, particles } = game;
  const w = game.viewW, h = game.viewH;
  ctx.save();
  if (particles.shake > 0) {
    ctx.translate((Math.random() - 0.5) * particles.shake, (Math.random() - 0.5) * particles.shake);
  }
  drawBackground(ctx, w, h, L, game.time);
  drawTerrain(ctx, w, h, L, game.time);
  drawJoints(ctx, world.joints);
  for (const b of world.bodies) {
    if (b.label === 'ground') continue;
    drawBody(ctx, b);
  }
  // Aim preview while dragging a plank or chain.
  const t = game.tools;
  if (t && t.mouse.down && t.dragStart) {
    drawAim(ctx, t.tool, t.dragStart, t.mouse, t.size);
  }
  particles.draw(ctx);
  ctx.restore();
}

function updateHud() {
  scoreEl.textContent = String(game.score);
  partsEl.textContent = String(game.world.bodies.filter((b) => !b.isStatic).length);
  gravityEl.textContent = GRAVITIES[game.gravityIdx].name;
}

function cycleGravity() {
  game.gravityIdx = (game.gravityIdx + 1) % GRAVITIES.length;
  const g = GRAVITIES[game.gravityIdx];
  game.world.gravity = g.value;
  document.getElementById('btnGravity').textContent = `${g.icon} Gravity: ${g.name}`;
  showToast(`Gravity: ${g.name}${g.value === 0 ? ' — everything floats!' : g.value < 0 ? ' — the sky is down!' : ''}`);
}
function toggleWind() {
  game.windOn = !game.windOn;
  document.getElementById('btnWind').textContent = `🍃 Wind: ${game.windOn ? 'On' : 'Off'}`;
  if (game.windOn) showToast('Wind on — watch light parts drift!');
}
function quake() {
  game.world.explode(game.viewW / 2, game.viewH / 2, 900, 260);
  game.particles.shake = 18;
  showToast('🌋 Quake! Everything jumps.');
}

// ---- input wiring ----
function canvasPos(e) {
  const rect = canvas.getBoundingClientRect();
  return { x: e.clientX - rect.left, y: e.clientY - rect.top };
}
canvas.addEventListener('pointerdown', (e) => {
  canvas.setPointerCapture(e.pointerId);
  const p = canvasPos(e);
  if (e.button === 2) { // right-drag always grabs
    const prev = game.tools.tool;
    game.tools.tool = 'grab';
    game.tools.press(p.x, p.y);
    game.tools.tool = prev;
    return;
  }
  game.tools.press(p.x, p.y);
});
canvas.addEventListener('pointermove', (e) => {
  const p = canvasPos(e);
  game.tools.move(p.x, p.y, 1 / 60);
});
canvas.addEventListener('pointerup', (e) => {
  const p = canvasPos(e);
  game.tools.release(p.x, p.y);
});
canvas.addEventListener('contextmenu', (e) => e.preventDefault());
canvas.addEventListener('wheel', (e) => { e.preventDefault(); game.tools.wheel(e.deltaY); }, { passive: false });

document.querySelectorAll('.tool').forEach((el) => {
  el.addEventListener('click', () => game.tools.setTool(el.dataset.tool));
});
document.getElementById('btnPause').addEventListener('click', () => {
  game.paused = !game.paused;
  document.getElementById('btnPause').textContent = game.paused ? '▶ Resume' : '⏸ Pause';
});
document.getElementById('btnReset').addEventListener('click', () => {
  buildScene(shotMode || 'demo');
  showToast('Scene rebuilt — fresh tower, fresh targets.');
});
document.getElementById('btnClear').addEventListener('click', () => {
  game.world.clearDynamic();
  game.scene = { targets: [], wheel: null, egg: null };
  showToast('Cleared — an empty sky. Build something!');
});
document.getElementById('btnGravity').addEventListener('click', cycleGravity);
document.getElementById('btnWind').addEventListener('click', toggleWind);
document.getElementById('btnQuake').addEventListener('click', quake);

window.addEventListener('keydown', (e) => {
  const k = e.key.toLowerCase();
  const toolKeys = { 1: 'ball', 2: 'box', 3: 'plank', 4: 'wheel', 5: 'chain', 6: 'sand', 7: 'bomb', 8: 'grab', 9: 'erase' };
  if (toolKeys[e.key]) game.tools.setTool(toolKeys[e.key]);
  else if (k === 'g') cycleGravity();
  else if (k === 'w') toggleWind();
  else if (k === 'q') quake();
  else if (k === 'p') document.getElementById('btnPause').click();
  else if (k === 'r') document.getElementById('btnReset').click();
  else if (k === 'c') document.getElementById('btnClear').click();
});
window.addEventListener('resize', () => { resize(); game.L = layoutFor(game.viewW, game.viewH); });

// ---- boot ----
resize();
game.tools = new ToolController(null, game.particles, {
  onSpawn: (b) => { addScore(5, b.x, b.y - b.r - 6, ''); },
  onBomb: () => { addScore(10); },
  onErase: () => {},
});
buildScene(shotMode || 'demo');
game.tools.world = game.world;

// Deterministic pre-roll for screenshots: run the scripted scene forward
// synchronously so the first painted frame already shows physics in motion.
// Overlays (banner/toast) stay off in shot mode so the scene stays clean.
if (shotMode) game.shotQuiet = true;
if (shotMode === 'cover') {
  const dyn = game.world.bodies.filter((b) => !b.isStatic);
  for (let i = 0; i < 5; i++) {
    const b = dyn[(i * 7 + 2) % dyn.length];
    b.vy = -320 - i * 40; b.vx = (i - 2) * 90;
  }
  for (let i = 0; i < 130; i++) {
    if (i === 95) {
      game.world.explode(200, game.L.leftPlatform.y - 150, 200, 950);
      game.particles.explosion(200, game.L.leftPlatform.y - 150);
    }
    game.world.step(1 / 60);
    if (i % 20 === 0) game.particles.update(1 / 60);
  }
  checkChallenges();
  game.particles.confetti(200, 200);
} else if (shotMode === 'collapse') {
  for (let i = 0; i < 190; i++) {
    if (i === 55) {
      game.world.explode(200, game.L.leftPlatform.y - 160, 210, 1000);
      game.particles.explosion(200, game.L.leftPlatform.y - 160);
    }
    game.world.step(1 / 60);
    if (i % 20 === 0) game.particles.update(1 / 60);
  }
  checkChallenges();
} else if (shotMode === 'bridge') {
  for (let i = 0; i < 110; i++) {
    game.world.step(1 / 60);
    if (i % 20 === 0) game.particles.update(1 / 60);
  }
  checkChallenges();
  game.particles.confetti(game.L.flagX - 50, game.L.groundY - 170);
}
render();
updateHud();
if (!shotMode) showToast('Welcome to Gravity Forge — drag to build, bomb to break!');

let last = performance.now();
function loop(now) {
  const dt = Math.min(1 / 30, (now - last) / 1000 || 1 / 60);
  last = now;
  frame(dt);
  updateHud();
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
