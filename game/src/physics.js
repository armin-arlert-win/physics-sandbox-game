// Gravity Forge — physics engine.
// A small impulse-based 2D rigid-body engine written for this game: circles and
// rotating boxes, gravity, restitution, friction, distance joints (chains) and
// radial explosions. No libraries. Fixed timestep, two substeps, iterative solver.
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function random() {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const MATERIALS = {
  ball:   { restitution: 0.72, friction: 0.25, density: 1.0 },
  crate:  { restitution: 0.18, friction: 0.55, density: 1.2 },
  plank:  { restitution: 0.12, friction: 0.6,  density: 0.7 },
  wheel:  { restitution: 0.35, friction: 0.9,  density: 1.4 },
  sand:   { restitution: 0.05, friction: 0.4,  density: 0.9 },
  chain:  { restitution: 0.1,  friction: 0.3,  density: 1.0 },
  target: { restitution: 0.25, friction: 0.5,  density: 1.0 },
  egg:    { restitution: 0.45, friction: 0.3,  density: 0.8 },
};

let nextBodyId = 1;

export function makeCircle(x, y, r, kind, color, opts = {}) {
  const m = MATERIALS[kind] || MATERIALS.ball;
  const mass = opts.static ? 0 : Math.PI * r * r * m.density * 0.004;
  return {
    id: nextBodyId++, shape: 'circle', kind, color,
    x, y, vx: 0, vy: 0, angle: opts.angle || 0, angVel: 0,
    r, w: r * 2, h: r * 2, mass, invMass: mass === 0 ? 0 : 1 / mass,
    inertia: mass === 0 ? 0 : 0.5 * mass * r * r,
    invInertia: 0, restitution: opts.restitution ?? m.restitution,
    friction: opts.friction ?? m.friction, isStatic: !!opts.static,
    label: opts.label || '', born: 0, flash: 0,
  };
}

export function makeBox(x, y, w, h, kind, color, opts = {}) {
  const m = MATERIALS[kind] || MATERIALS.crate;
  const mass = opts.static ? 0 : w * h * m.density * 0.004;
  const inertia = mass === 0 ? 0 : (mass * (w * w + h * h)) / 12;
  const body = {
    id: nextBodyId++, shape: 'box', kind, color,
    x, y, vx: 0, vy: 0, angle: opts.angle || 0, angVel: 0,
    r: Math.hypot(w, h) / 2, w, h, mass, invMass: mass === 0 ? 0 : 1 / mass,
    inertia, invInertia: inertia === 0 ? 0 : 1 / inertia,
    restitution: opts.restitution ?? m.restitution,
    friction: opts.friction ?? m.friction, isStatic: !!opts.static,
    label: opts.label || '', born: 0, flash: 0,
  };
  return body;
}

export function bodyCorners(b) {
  const c = Math.cos(b.angle), s = Math.sin(b.angle);
  const hw = b.w / 2, hh = b.h / 2;
  const pts = [[-hw, -hh], [hw, -hh], [hw, hh], [-hw, hh]];
  return pts.map(([px, py]) => ({ x: b.x + px * c - py * s, y: b.y + px * s + py * c }));
}

function applyImpulseAt(body, jx, jy, px, py) {
  if (body.isStatic) return;
  body.vx += jx * body.invMass;
  body.vy += jy * body.invMass;
  const rx = px - body.x, ry = py - body.y;
  body.angVel += (rx * jy - ry * jx) * body.invInertia;
}

function resolvePair(a, b, nx, ny, pen, px, py) {
  // Positional correction, split by inverse mass.
  const totalInv = a.invMass + b.invMass;
  if (totalInv === 0) return;
  const percent = 0.7, slop = 0.5;
  const corr = (Math.max(pen - slop, 0) / totalInv) * percent;
  if (!a.isStatic) { a.x -= nx * corr * a.invMass; a.y -= ny * corr * a.invMass; }
  if (!b.isStatic) { b.x += nx * corr * b.invMass; b.y += ny * corr * b.invMass; }
  // Relative velocity at the contact point.
  const rax = px - a.x, ray = py - a.y, rbx = px - b.x, rby = py - b.y;
  const avx = a.vx - a.angVel * ray, avy = a.vy + a.angVel * rax;
  const bvx = b.vx - b.angVel * rby, bvy = b.vy + b.angVel * rbx;
  const rvx = bvx - avx, rvy = bvy - avy;
  const velAlong = rvx * nx + rvy * ny;
  if (velAlong > 0) return;
  const e = Math.min(a.restitution, b.restitution);
  const raCn = rax * ny - ray * nx, rbCn = rbx * ny - rby * nx;
  const massSum = totalInv + raCn * raCn * a.invInertia + rbCn * rbCn * b.invInertia;
  let j = -(1 + e) * velAlong / massSum;
  const jx = j * nx, jy = j * ny;
  applyImpulseAt(a, -jx, -jy, px, py);
  applyImpulseAt(b, jx, jy, px, py);
  // Friction impulse.
  const tx = -ny, ty = nx;
  const rvx2 = (b.vx - b.angVel * rby) - (a.vx - a.angVel * ray);
  const rvy2 = (b.vy + b.angVel * rbx) - (a.vy + a.angVel * rax);
  const velTangent = rvx2 * tx + rvy2 * ty;
  const mu = Math.sqrt(a.friction * b.friction);
  const raCt = rax * ty - ray * tx, rbCt = rbx * ty - rby * tx;
  const massT = totalInv + raCt * raCt * a.invInertia + rbCt * rbCt * b.invInertia;
  let jt = -velTangent / massT;
  jt = Math.max(-j * mu, Math.min(j * mu, jt));
  applyImpulseAt(a, -jt * tx, -jt * ty, px, py);
  applyImpulseAt(b, jt * tx, jt * ty, px, py);
}

function collideCircleCircle(a, b) {
  const dx = b.x - a.x, dy = b.y - a.y;
  const distSq = dx * dx + dy * dy, rSum = a.r + b.r;
  if (distSq >= rSum * rSum || distSq === 0) return;
  const dist = Math.sqrt(distSq);
  const nx = dx / dist, ny = dy / dist;
  resolvePair(a, b, nx, ny, rSum - dist, a.x + nx * a.r, a.y + ny * a.r);
}

function collideCircleBox(circle, box) {
  const c = Math.cos(-box.angle), s = Math.sin(-box.angle);
  const dx = circle.x - box.x, dy = circle.y - box.y;
  const lx = dx * c - dy * s, ly = dx * s + dy * c;
  const hw = box.w / 2, hh = box.h / 2;
  const cx = Math.max(-hw, Math.min(hw, lx)), cy = Math.max(-hh, Math.min(hh, ly));
  let nx, ny, pen, px, py;
  const ddx = lx - cx, ddy = ly - cy;
  const distSq = ddx * ddx + ddy * ddy;
  if (distSq > circle.r * circle.r) return;
  if (distSq > 0.0001) {
    const dist = Math.sqrt(distSq);
    const cc = Math.cos(box.angle), ss = Math.sin(box.angle);
    nx = (ddx / dist) * cc - (ddy / dist) * ss;
    ny = (ddx / dist) * ss + (ddy / dist) * cc;
    pen = circle.r - dist;
    px = box.x + cx * cc - cy * ss; py = box.y + cx * ss + cy * cc;
  } else {
    // Circle centre inside the box: push out along the shallowest axis.
    const ox = hw - Math.abs(lx), oy = hh - Math.abs(ly);
    const cc = Math.cos(box.angle), ss = Math.sin(box.angle);
    if (ox < oy) { const sx = lx >= 0 ? 1 : -1; nx = sx * cc; ny = sx * ss; pen = ox + circle.r; px = box.x + sx * hw * cc; py = box.y + sx * hw * ss; }
    else { const sy = ly >= 0 ? 1 : -1; nx = -sy * ss; ny = sy * cc; pen = oy + circle.r; px = box.x - sy * hh * ss; py = box.y + sy * hh * cc; }
  }
  resolvePair(box, circle, nx, ny, pen, px, py);
}

function projectCorners(corners, ax, ay) {
  let min = Infinity, max = -Infinity;
  for (const p of corners) {
    const v = p.x * ax + p.y * ay;
    if (v < min) min = v; if (v > max) max = v;
  }
  return [min, max];
}

function collideBoxBox(a, b) {
  const ca = bodyCorners(a), cb = bodyCorners(b);
  const axes = [];
  for (const ang of [a.angle, a.angle + Math.PI / 2, b.angle, b.angle + Math.PI / 2]) {
    axes.push([Math.cos(ang), Math.sin(ang)]);
  }
  let minOverlap = Infinity, bestAxis = null;
  for (const [ax, ay] of axes) {
    const [minA, maxA] = projectCorners(ca, ax, ay);
    const [minB, maxB] = projectCorners(cb, ax, ay);
    const overlap = Math.min(maxA, maxB) - Math.max(minA, minB);
    if (overlap <= 0) return;
    if (overlap < minOverlap) { minOverlap = overlap; bestAxis = [ax, ay]; }
  }
  let [nx, ny] = bestAxis;
  if ((b.x - a.x) * nx + (b.y - a.y) * ny < 0) { nx = -nx; ny = -ny; }
  // Contact point: deepest corner of B inside A, else midpoint.
  let px = (a.x + b.x) / 2, py = (a.y + b.y) / 2;
  resolvePair(a, b, nx, ny, minOverlap, px, py);
}

export function collidePair(a, b) {
  if (a.isStatic && b.isStatic) return;
  if (a.shape === 'circle' && b.shape === 'circle') collideCircleCircle(a, b);
  else if (a.shape === 'circle' && b.shape === 'box') collideCircleBox(a, b);
  else if (a.shape === 'box' && b.shape === 'circle') collideCircleBox(b, a);
  else collideBoxBox(a, b);
}

export class World {
  constructor(width, height) {
    this.width = width; this.height = height;
    this.bodies = []; this.joints = [];
    this.gravity = 900; this.wind = 0; this.time = 0; this.stepCount = 0;
    this.maxBodies = 240;
  }
  add(body) {
    body.born = this.stepCount;
    if (!body.isStatic && this.bodies.filter((b) => !b.isStatic).length >= this.maxBodies) {
      const oldest = this.bodies.find((b) => !b.isStatic && b.kind !== 'target' && b.kind !== 'egg');
      if (oldest) this.remove(oldest);
    }
    this.bodies.push(body);
    return body;
  }
  remove(body) {
    this.bodies = this.bodies.filter((b) => b !== body);
    this.joints = this.joints.filter((j) => j.a !== body && j.b !== body);
  }
  clearDynamic() {
    this.bodies = this.bodies.filter((b) => b.isStatic);
    this.joints = [];
  }
  addJoint(a, b, restLength) {
    const j = { a, b, rest: restLength };
    this.joints.push(j);
    return j;
  }
  explode(x, y, radius, power) {
    for (const b of this.bodies) {
      if (b.isStatic) continue;
      const dx = b.x - x, dy = b.y - y;
      const d = Math.hypot(dx, dy) || 1;
      if (d > radius + b.r) continue;
      const fall = 1 - d / (radius + b.r);
      const f = power * fall;
      b.vx += (dx / d) * f * b.invMass * 60;
      b.vy += (dy / d) * f * b.invMass * 60 - f * 0.35;
      b.angVel += (Math.random() - 0.5) * 14 * fall;
      b.flash = 1;
    }
  }
  step(dt) {
    const sub = 2, h = dt / sub;
    for (let s = 0; s < sub; s++) this.integrate(h);
    this.time += dt; this.stepCount++;
  }
  integrate(h) {
    for (const b of this.bodies) {
      if (b.isStatic) continue;
      b.vy += this.gravity * h;
      b.vx += this.wind * h;
      b.vx *= (1 - 0.02 * h * 60 * 0.1);
      b.vy *= (1 - 0.004 * h * 60 * 0.1);
      b.x += b.vx * h; b.y += b.vy * h;
      b.angle += b.angVel * h;
      b.angVel *= (1 - 0.06 * h * 60 * 0.12);
      if (b.flash > 0) b.flash = Math.max(0, b.flash - h * 4);
    }
    // Solve joints (chains) a few iterations.
    for (let iter = 0; iter < 3; iter++) {
      for (const j of this.joints) {
        const dx = j.b.x - j.a.x, dy = j.b.y - j.a.y;
        const d = Math.hypot(dx, dy) || 0.0001;
        const diff = (d - j.rest) / d;
        const w1 = j.a.invMass, w2 = j.b.invMass, w = w1 + w2;
        if (w === 0) continue;
        const ox = dx * diff, oy = dy * diff;
        if (!j.a.isStatic) { j.a.x += ox * (w1 / w); j.a.y += oy * (w1 / w); }
        if (!j.b.isStatic) { j.b.x -= ox * (w2 / w); j.b.y -= oy * (w2 / w); }
      }
    }
    // Broadphase: simple O(n^2) with a spatial skip by bounding radius.
    const list = this.bodies;
    for (let i = 0; i < list.length; i++) {
      for (let k = i + 1; k < list.length; k++) {
        const a = list[i], b = list[k];
        if (a.isStatic && b.isStatic) continue;
        const dx = b.x - a.x, dy = b.y - a.y;
        const rr = a.r + b.r;
        if (dx * dx + dy * dy > rr * rr) continue;
        collidePair(a, b);
      }
    }
  }
}
