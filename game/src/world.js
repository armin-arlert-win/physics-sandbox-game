// Gravity Forge — world building: static terrain, demo scenes and challenges.
// Every scene is built from the same body factories so the player can knock it
// all down and rebuild it. Coordinates are in world pixels; the stage adapts
// to the canvas size through the layout() values exported here.
import { makeBox, makeCircle, mulberry32 } from './physics.js';

export const PALETTE = {
  ball: ['#ff5d73', '#4ecdc4', '#ffd23e', '#8fb4ff', '#b388ff', '#ff9f43'],
  crate: ['#ffb02e', '#ff8a3d', '#f4a259'],
  plank: '#c98f4e',
  wheel: '#37415c',
  sand: '#ffe08a',
  target: '#e63946',
  egg: '#ffd23e',
};

export function layoutFor(width, height) {
  const groundY = height - 46;
  return {
    groundY,
    ground: { x: width / 2, y: groundY + 23, w: width + 40, h: 46 },
    leftPlatform: { x: 150, y: groundY - 130, w: 240, h: 22 },
    rightPlatform: { x: width - 170, y: groundY - 190, w: 230, h: 22 },
    gap: { x0: width * 0.52, x1: width * 0.78, y: groundY },
    starY: 150,
    flagX: width - 90,
  };
}

export function buildTerrain(world, L) {
  const ground = makeBox(L.ground.x, L.ground.y, L.ground.w, L.ground.h, 'crate', '#5d7a4a', { static: true });
  ground.label = 'ground';
  world.add(ground);
  const left = makeBox(L.leftPlatform.x, L.leftPlatform.y, L.leftPlatform.w, L.leftPlatform.h, 'plank', '#8a6a42', { static: true });
  left.label = 'shelf';
  world.add(left);
  const right = makeBox(L.rightPlatform.x, L.rightPlatform.y, L.rightPlatform.w, L.rightPlatform.h, 'plank', '#8a6a42', { static: true });
  right.label = 'shelf';
  world.add(right);
  // Canyon walls: the gap the bridge challenge must span.
  const wallL = makeBox(L.gap.x0 - 12, L.gap.y - 60, 24, 120, 'crate', '#6b5a8a', { static: true });
  wallL.label = 'canyon';
  world.add(wallL);
  const wallR = makeBox(L.gap.x1 + 12, L.gap.y - 60, 24, 120, 'crate', '#6b5a8a', { static: true });
  wallR.label = 'canyon';
  world.add(wallR);
  // A sloped ramp on the left for balls to roll down.
  const ramp = makeBox(330, L.groundY - 58, 210, 18, 'plank', '#8a6a42', { static: true, angle: 0.32 });
  ramp.label = 'ramp';
  world.add(ramp);
}

function stackTower(world, x, baseY, rng) {
  const colors = PALETTE.crate;
  let y = baseY;
  const rows = [3, 3, 2, 2, 1];
  for (let r = 0; r < rows.length; r++) {
    const n = rows[r];
    const w = 58;
    for (let i = 0; i < n; i++) {
      const bx = x + (i - (n - 1) / 2) * (w + 3);
      const jitter = (rng() - 0.5) * 3;
      const b = makeBox(bx + jitter, y - 20, w, 40, 'crate', colors[(r + i) % colors.length]);
      world.add(b);
    }
    y -= 42;
  }
  // A ball balanced on top, ready to roll off.
  const top = makeCircle(x, y - 14, 17, 'ball', PALETTE.ball[0]);
  world.add(top);
  return y;
}

function buildBridge(world, L, rng) {
  // A plank bridge across the canyon, held by two chains from above.
  const x0 = L.gap.x0 + 26, x1 = L.gap.x1 - 26;
  const n = 5, y = L.gap.y - 96;
  let prev = null;
  for (let i = 0; i < n; i++) {
    const px = x0 + ((x1 - x0) * i) / (n - 1);
    const plank = makeBox(px, y, 58, 14, 'plank', PALETTE.plank, { angle: (rng() - 0.5) * 0.06 });
    world.add(plank);
    if (prev) world.addJoint(prev, plank, 56);
    prev = plank;
  }
  return { x0, x1, y };
}

function placeTargets(world, L) {
  const targets = [];
  for (let i = 0; i < 5; i++) {
    const tx = L.rightPlatform.x - 88 + i * 44;
    const t = makeBox(tx, L.rightPlatform.y - 34, 34, 34, 'target', PALETTE.target, { label: 'target' });
    t.homeX = tx; t.homeY = L.rightPlatform.y - 34;
    world.add(t);
    targets.push(t);
  }
  return targets;
}

function scatterBalls(world, L, rng) {
  const spots = [
    [L.gap.x0 - 150, L.groundY - 120], [L.gap.x0 - 110, L.groundY - 60],
    [180, L.groundY - 260], [250, L.groundY - 200], [L.gap.x1 + 60, L.groundY - 90],
  ];
  for (let i = 0; i < spots.length; i++) {
    const [x, y] = spots[i];
    const r = 13 + rng() * 12;
    const b = makeCircle(x, y, r, 'ball', PALETTE.ball[i % PALETTE.ball.length]);
    b.vx = (rng() - 0.5) * 60;
    world.add(b);
  }
}

// The full demo scene: tower, bridge, targets, balls, wheel and the golden egg.
// This is what a new player sees, and what the cover screenshot captures.
export function buildDemoScene(world, L, seed = 7) {
  const rng = mulberry32(seed);
  buildTerrain(world, L);
  stackTower(world, 150, L.leftPlatform.y - 12, rng);
  buildBridge(world, L, rng);
  const targets = placeTargets(world, L);
  scatterBalls(world, L, rng);
  // A wheel parked on the ramp, ready to roll into the canyon.
  const wheel = makeCircle(300, L.groundY - 150, 26, 'wheel', PALETTE.wheel, { label: 'wheel' });
  wheel.homeX = 300;
  world.add(wheel);
  // The golden egg in its nest on the right shelf.
  const egg = makeCircle(L.rightPlatform.x + 60, L.rightPlatform.y - 40, 18, 'egg', PALETTE.egg, { label: 'egg' });
  world.add(egg);
  // A hanging chain with a wrecking ball over the tower — pure sandbox theatre.
  const anchor = makeBox(430, 96, 10, 10, 'crate', '#3a4152', { static: true });
  world.add(anchor);
  let prev = anchor;
  for (let i = 1; i <= 6; i++) {
    const link = makeCircle(430, 96 + i * 24, 7, 'chain', '#b8c4dc');
    world.add(link);
    world.addJoint(prev, link, 24);
    prev = link;
  }
  const wreck = makeCircle(430, 96 + 7 * 24, 22, 'ball', '#37415c', { label: 'wreck' });
  world.add(wreck);
  world.addJoint(prev, wreck, 26);
  return { targets, wheel, egg };
}

// A taller, denser tower for the collapse screenshot.
export function buildCollapseScene(world, L, seed = 21) {
  const rng = mulberry32(seed);
  buildTerrain(world, L);
  stackTower(world, 150, L.leftPlatform.y - 12, rng);
  stackTower(world, 260, L.groundY - 22, rng);
  const targets = placeTargets(world, L);
  scatterBalls(world, L, rng);
  const wheel = makeCircle(330, L.groundY - 160, 26, 'wheel', PALETTE.wheel, { label: 'wheel' });
  world.add(wheel);
  for (let i = 0; i < 6; i++) {
    const b = makeCircle(560 + rng() * 160, 120 + rng() * 120, 12 + rng() * 10, 'ball', PALETTE.ball[i % PALETTE.ball.length]);
    world.add(b);
  }
  return { targets, wheel, egg: null };
}

// The bridge challenge scene: wheel waiting left of the gap, flag on the right.
export function buildBridgeScene(world, L, seed = 4) {
  const rng = mulberry32(seed);
  buildTerrain(world, L);
  const targets = placeTargets(world, L);
  // A half-built bridge: two planks already placed, the rest is the player's job.
  const mid1 = makeBox((L.gap.x0 + L.gap.x1) / 2 - 40, L.gap.y - 96, 70, 14, 'plank', PALETTE.plank);
  world.add(mid1);
  const mid2 = makeBox((L.gap.x0 + L.gap.x1) / 2 + 40, L.gap.y - 96, 70, 14, 'plank', PALETTE.plank, { angle: 0.08 });
  world.add(mid2);
  world.addJoint(mid1, mid2, 70);
  const wheel = makeCircle(L.gap.x0 - 60, L.gap.y - 60, 26, 'wheel', PALETTE.wheel, { label: 'wheel' });
  wheel.vx = 40;
  world.add(wheel);
  stackTower(world, 150, L.leftPlatform.y - 12, rng);
  scatterBalls(world, L, rng);
  return { targets, wheel, egg: null };
}
