// Gravity Forge — tools and input.
// One tool per job: spawn balls, crates, planks, wheels, chains and sand;
// detonate bombs, grab parts, erase parts. Mouse + wheel + keyboard shortcuts.
// All spawning goes through here so the HUD can score it.
import { makeBox, makeCircle } from './physics.js';
import { PALETTE } from './world.js';

export const TOOLS = {
  ball: { name: 'Ball', key: '1' },
  box: { name: 'Crate', key: '2' },
  plank: { name: 'Plank', key: '3' },
  wheel: { name: 'Wheel', key: '4' },
  chain: { name: 'Chain', key: '5' },
  sand: { name: 'Sand', key: '6' },
  bomb: { name: 'Bomb', key: '7' },
  grab: { name: 'Grab', key: '8' },
  erase: { name: 'Erase', key: '9' },
};

function pickColor(list, n) {
  return list[n % list.length];
}

export class ToolController {
  constructor(world, particles, hooks) {
    this.world = world;
    this.particles = particles;
    this.hooks = hooks; // { onSpawn(body), onBomb(x, y), onErase(body) }
    this.tool = 'ball';
    this.size = 18; // brush radius / half-size, changed with the wheel
    this.spawnCount = 0;
    this.mouse = { x: 0, y: 0, down: false };
    this.dragStart = null;
    this.grabbed = null;
    this.grabOffset = { x: 0, y: 0 };
    this.sandAcc = 0;
    this.lastSand = 0;
  }
  setTool(name) {
    if (!TOOLS[name]) return;
    this.tool = name;
    this.dragStart = null;
    this.grabbed = null;
    document.querySelectorAll('.tool').forEach((el) => {
      el.classList.toggle('selected', el.dataset.tool === name);
    });
  }
  bodyAt(x, y) {
    let best = null, bestD = Infinity;
    for (const b of this.world.bodies) {
      if (b.isStatic && b.label === 'ground') continue;
      const d = Math.hypot(b.x - x, b.y - y);
      const reach = b.r + 6;
      if (d < reach && d < bestD) { best = b; bestD = d; }
    }
    return best;
  }
  spawnAt(x, y) {
    const w = this.world;
    let body = null;
    if (this.tool === 'ball') {
      body = makeCircle(x, y, this.size, 'ball', pickColor(PALETTE.ball, this.spawnCount));
    } else if (this.tool === 'box') {
      const s = this.size * 1.7;
      body = makeBox(x, y, s, s, 'crate', pickColor(PALETTE.crate, this.spawnCount));
    } else if (this.tool === 'wheel') {
      body = makeCircle(x, y, this.size + 8, 'wheel', PALETTE.wheel, { label: 'wheel' });
    }
    if (body) {
      body.vx = (Math.random() - 0.5) * 20;
      w.add(body);
      this.spawnCount++;
      this.particles.dust(x, y, 4);
      this.hooks.onSpawn(body);
    }
    return body;
  }
  placePlank(x0, y0, x1, y1) {
    const len = Math.hypot(x1 - x0, y1 - y0);
    if (len < 26) return null;
    const clamped = Math.min(len, 260);
    const mx = (x0 + x1) / 2, my = (y0 + y1) / 2;
    const angle = Math.atan2(y1 - y0, x1 - x0);
    const body = makeBox(mx, my, clamped, 14, 'plank', PALETTE.plank, { angle });
    this.world.add(body);
    this.spawnCount++;
    this.particles.dust(mx, my, 5);
    this.hooks.onSpawn(body);
    return body;
  }
  placeChain(x0, y0, x1, y1) {
    const len = Math.hypot(x1 - x0, y1 - y0);
    if (len < 30) return null;
    const n = Math.max(3, Math.min(9, Math.round(len / 24)));
    let prev = null;
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      const link = makeCircle(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t, 7, 'chain', '#b8c4dc');
      this.world.add(link);
      if (prev) this.world.addJoint(prev, link, 24);
      prev = link;
    }
    this.spawnCount++;
    this.hooks.onSpawn(prev);
    return prev;
  }
  pourSand(x, y, dt) {
    this.sandAcc += dt;
    const interval = 0.03;
    while (this.sandAcc > interval) {
      this.sandAcc -= interval;
      const sx = x + (Math.random() - 0.5) * 14;
      const grain = makeCircle(sx, y, 3.5 + Math.random() * 1.5, 'sand', PALETTE.sand);
      grain.vy = 30;
      this.world.add(grain);
    }
    this.spawnCount++;
  }
  detonate(x, y) {
    this.world.explode(x, y, 170, 900);
    this.particles.explosion(x, y);
    this.hooks.onBomb(x, y);
  }
  press(x, y) {
    this.mouse.down = true;
    this.mouse.x = x; this.mouse.y = y;
    if (this.tool === 'bomb') { this.detonate(x, y); return; }
    if (this.tool === 'erase') {
      const b = this.bodyAt(x, y);
      if (b && !b.isStatic) {
        this.particles.burst(b.x, b.y, 12, ['#ff8fa3', '#ffffff'], 200, 0.5, 4);
        this.world.remove(b);
        this.hooks.onErase(b);
      }
      return;
    }
    if (this.tool === 'grab') {
      const b = this.bodyAt(x, y);
      if (b && !b.isStatic) {
        this.grabbed = b;
        this.grabOffset.x = b.x - x; this.grabOffset.y = b.y - y;
      }
      return;
    }
    if (this.tool === 'plank' || this.tool === 'chain') {
      this.dragStart = { x, y };
      return;
    }
    if (this.tool === 'sand') { this.pourSand(x, y, 0.05); return; }
    this.spawnAt(x, y);
  }
  move(x, y, dt) {
    this.mouse.x = x; this.mouse.y = y;
    if (!this.mouse.down) return;
    if (this.tool === 'sand') { this.pourSand(x, y, dt); return; }
    if (this.tool === 'grab' && this.grabbed) {
      const b = this.grabbed;
      const tx = x + this.grabOffset.x, ty = y + this.grabOffset.y;
      b.vx = (tx - b.x) * 12;
      b.vy = (ty - b.y) * 12;
      b.angVel *= 0.8;
      if (Math.random() < 0.3) this.particles.trail(b.x, b.y, '#8fd0ff');
    }
  }
  release(x, y) {
    this.mouse.down = false;
    if (this.dragStart) {
      if (this.tool === 'plank') this.placePlank(this.dragStart.x, this.dragStart.y, x, y);
      if (this.tool === 'chain') this.placeChain(this.dragStart.x, this.dragStart.y, x, y);
      this.dragStart = null;
    }
    this.grabbed = null;
  }
  wheel(delta) {
    this.size = Math.max(9, Math.min(46, this.size - Math.sign(delta) * 3));
  }
}
