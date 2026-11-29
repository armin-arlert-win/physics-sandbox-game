// Gravity Forge — renderer.
// Draws the sky, terrain, star line, flag, every body with material texture,
// joints, aim previews and floating dust. Canvas 2D only, no images.
import { bodyCorners } from './physics.js';

export function drawBackground(ctx, w, h, L, time) {
  const sky = ctx.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0, '#1b2b52');
  sky.addColorStop(0.55, '#3a5a8c');
  sky.addColorStop(1, '#7fa3c9');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h);
  // Stars in the upper sky.
  ctx.fillStyle = 'rgba(255,255,255,0.7)';
  for (let i = 0; i < 40; i++) {
    const sx = (i * 173.3) % w, sy = (i * 97.7) % 150;
    const tw = 0.4 + 0.6 * Math.abs(Math.sin(time * 0.7 + i));
    ctx.globalAlpha = tw * 0.8;
    ctx.fillRect(sx, sy, 2, 2);
  }
  ctx.globalAlpha = 1;
  // Moon.
  ctx.fillStyle = '#f4ead0';
  ctx.beginPath(); ctx.arc(w - 130, 84, 30, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(180,170,140,0.5)';
  ctx.beginPath(); ctx.arc(w - 140, 76, 7, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(w - 118, 94, 5, 0, Math.PI * 2); ctx.fill();
  // Drifting clouds.
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  for (let i = 0; i < 4; i++) {
    const cx = ((i * 340 + time * (8 + i * 3)) % (w + 260)) - 130;
    const cy = 60 + i * 46;
    ctx.beginPath();
    ctx.ellipse(cx, cy, 64, 18, 0, 0, Math.PI * 2);
    ctx.ellipse(cx + 34, cy + 6, 44, 14, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // Distant hills.
  ctx.fillStyle = '#2c4a6e';
  ctx.beginPath();
  ctx.moveTo(0, L.groundY);
  for (let x = 0; x <= w; x += 40) ctx.lineTo(x, L.groundY - 60 - Math.sin(x * 0.008) * 34);
  ctx.lineTo(w, L.groundY); ctx.closePath(); ctx.fill();
  // Faint build grid.
  ctx.strokeStyle = 'rgba(255,255,255,0.05)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let x = 0; x <= w; x += 52) { ctx.moveTo(x, 0); ctx.lineTo(x, h); }
  for (let y = 0; y <= h; y += 52) { ctx.moveTo(0, y); ctx.lineTo(w, y); }
  ctx.stroke();
  // Star line: the Sky Tower goal.
  ctx.save();
  ctx.setLineDash([14, 10]);
  ctx.strokeStyle = '#ffd23e'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(0, L.starY); ctx.lineTo(w, L.starY); ctx.stroke();
  ctx.setLineDash([]);
  ctx.font = '900 15px "Segoe UI", system-ui, sans-serif';
  ctx.textAlign = 'left'; ctx.fillStyle = '#ffd23e';
  ctx.fillText('★ SKY LINE — build up here!', 14, L.starY - 10);
  ctx.restore();
}

export function drawTerrain(ctx, w, h, L, time) {
  // Ground: grass top, dirt body, speckles.
  const g = L.ground;
  ctx.fillStyle = '#4c6b3c';
  ctx.fillRect(0, L.groundY, w, h - L.groundY);
  ctx.fillStyle = '#37c978';
  ctx.fillRect(0, L.groundY, w, 10);
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  for (let i = 0; i < 60; i++) {
    const sx = (i * 131.7) % w, sy = L.groundY + 18 + ((i * 57.3) % (h - L.groundY - 24));
    ctx.fillRect(sx, sy, 5, 3);
  }
  // Canyon: dark pit between the walls.
  const grad = ctx.createLinearGradient(0, L.gap.y - 130, 0, L.gap.y);
  grad.addColorStop(0, '#0a0f1e'); grad.addColorStop(1, '#1a2340');
  ctx.fillStyle = grad;
  ctx.fillRect(L.gap.x0, L.gap.y - 130, L.gap.x1 - L.gap.x0, 130);
  ctx.strokeStyle = '#6b5a8a'; ctx.lineWidth = 3;
  ctx.strokeRect(L.gap.x0, L.gap.y - 130, L.gap.x1 - L.gap.x0, 130);
  ctx.fillStyle = '#8fb4ff';
  ctx.font = '900 13px "Segoe UI", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('CANYON — bridge it!', (L.gap.x0 + L.gap.x1) / 2, L.gap.y - 8);
  // Flag on the far side.
  const fx = L.flagX, fy = L.groundY;
  ctx.strokeStyle = '#e8eefc'; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.moveTo(fx, fy); ctx.lineTo(fx, fy - 92); ctx.stroke();
  const wave = Math.sin(time * 3) * 4;
  ctx.fillStyle = '#37c978';
  ctx.beginPath();
  ctx.moveTo(fx, fy - 92); ctx.lineTo(fx + 44, fy - 80 + wave); ctx.lineTo(fx, fy - 66);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#e8eefc';
  ctx.font = '900 13px "Segoe UI", system-ui, sans-serif';
  ctx.fillText('⚑ GOAL', fx - 6, fy - 100);
}

function shade(color, f) {
  const n = parseInt(color.slice(1), 16);
  const r = Math.min(255, Math.max(0, Math.round(((n >> 16) & 255) * f)));
  const g = Math.min(255, Math.max(0, Math.round(((n >> 8) & 255) * f)));
  const b = Math.min(255, Math.max(0, Math.round((n & 255) * f)));
  return `rgb(${r},${g},${b})`;
}

export function drawBody(ctx, b) {
  ctx.save();
  ctx.translate(b.x, b.y);
  ctx.rotate(b.angle);
  const flash = b.flash > 0 ? b.flash : 0;
  if (b.shape === 'circle') {
    const grad = ctx.createRadialGradient(-b.r * 0.35, -b.r * 0.4, b.r * 0.1, 0, 0, b.r);
    grad.addColorStop(0, shade(b.color, 1.35));
    grad.addColorStop(1, shade(b.color, 0.75));
    ctx.fillStyle = grad;
    ctx.beginPath(); ctx.arc(0, 0, b.r, 0, Math.PI * 2); ctx.fill();
    ctx.lineWidth = 2.5; ctx.strokeStyle = 'rgba(10,15,30,0.55)';
    ctx.stroke();
    if (b.kind === 'wheel' || b.label === 'wreck') {
      ctx.fillStyle = '#141d33';
      ctx.beginPath(); ctx.arc(0, 0, b.r * 0.55, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#8fa5cf'; ctx.lineWidth = 3;
      for (let i = 0; i < 4; i++) {
        const a = (i * Math.PI) / 2;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(Math.cos(a) * b.r * 0.9, Math.sin(a) * b.r * 0.9);
        ctx.stroke();
      }
      ctx.fillStyle = '#ffd23e';
      ctx.beginPath(); ctx.arc(0, 0, b.r * 0.16, 0, Math.PI * 2); ctx.fill();
    } else if (b.kind === 'egg') {
      ctx.fillStyle = 'rgba(255,255,255,0.85)';
      ctx.beginPath(); ctx.ellipse(-b.r * 0.3, -b.r * 0.4, b.r * 0.22, b.r * 0.3, 0.4, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#7a4d00';
      ctx.font = `900 ${Math.max(10, b.r * 0.9)}px "Segoe UI", sans-serif`;
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('★', 0, 1);
    } else {
      ctx.strokeStyle = 'rgba(255,255,255,0.55)'; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.arc(0, 0, b.r * 0.62, Math.PI * 1.15, Math.PI * 1.65); ctx.stroke();
    }
    if (b.kind === 'chain') {
      ctx.fillStyle = 'rgba(10,15,30,0.5)';
      ctx.beginPath(); ctx.arc(0, 0, b.r * 0.4, 0, Math.PI * 2); ctx.fill();
    }
  } else {
    const corners = bodyCorners({ ...b, x: 0, y: 0 });
    ctx.beginPath();
    ctx.moveTo(corners[0].x, corners[0].y);
    for (let i = 1; i < 4; i++) ctx.lineTo(corners[i].x, corners[i].y);
    ctx.closePath();
    if (b.kind === 'plank') {
      ctx.fillStyle = b.color;
      ctx.fill();
      ctx.strokeStyle = 'rgba(90,55,20,0.8)'; ctx.lineWidth = 2; ctx.stroke();
      ctx.strokeStyle = 'rgba(120,75,30,0.6)'; ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(-b.w / 2 + 6, -b.h / 4); ctx.lineTo(b.w / 2 - 6, -b.h / 4);
      ctx.moveTo(-b.w / 2 + 6, b.h / 4); ctx.lineTo(b.w / 2 - 6, b.h / 4);
      ctx.stroke();
    } else if (b.isStatic && b.label === 'ground') {
      ctx.fillStyle = '#4c6b3c'; ctx.fill();
    } else if (b.isStatic) {
      ctx.fillStyle = b.color; ctx.fill();
      ctx.strokeStyle = 'rgba(10,15,30,0.5)'; ctx.lineWidth = 2; ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.25)';
      ctx.fillRect(-b.w / 2 + 4, -b.h / 2 + 3, b.w - 8, 4);
    } else {
      const grad = ctx.createLinearGradient(0, -b.h / 2, 0, b.h / 2);
      grad.addColorStop(0, shade(b.color, 1.25));
      grad.addColorStop(1, shade(b.color, 0.8));
      ctx.fillStyle = grad; ctx.fill();
      ctx.lineWidth = 2.5; ctx.strokeStyle = 'rgba(10,15,30,0.55)'; ctx.stroke();
      // Bolts in the corners.
      ctx.fillStyle = 'rgba(10,15,30,0.45)';
      const bx = b.w / 2 - 8, by = b.h / 2 - 8;
      for (const [sx, sy] of [[-bx, -by], [bx, -by], [-bx, by], [bx, by]]) {
        ctx.beginPath(); ctx.arc(sx, sy, 3, 0, Math.PI * 2); ctx.fill();
      }
      if (b.kind === 'target') {
        ctx.fillStyle = '#fff';
        ctx.beginPath(); ctx.arc(0, 0, b.w * 0.22, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#e63946';
        ctx.beginPath(); ctx.arc(0, 0, b.w * 0.11, 0, Math.PI * 2); ctx.fill();
      }
    }
  }
  if (flash > 0) {
    ctx.globalAlpha = flash * 0.7;
    ctx.fillStyle = '#fff';
    if (b.shape === 'circle') { ctx.beginPath(); ctx.arc(0, 0, b.r, 0, Math.PI * 2); ctx.fill(); }
    else ctx.fillRect(-b.w / 2, -b.h / 2, b.w, b.h);
    ctx.globalAlpha = 1;
  }
  ctx.restore();
}

export function drawJoints(ctx, joints) {
  ctx.strokeStyle = '#c9d4ea'; ctx.lineWidth = 3;
  ctx.beginPath();
  for (const j of joints) {
    ctx.moveTo(j.a.x, j.a.y); ctx.lineTo(j.b.x, j.b.y);
  }
  ctx.stroke();
}

export function drawAim(ctx, tool, start, current, size) {
  if (!start || !current) return;
  ctx.save();
  ctx.strokeStyle = 'rgba(255,210,62,0.9)';
  ctx.fillStyle = 'rgba(255,210,62,0.18)';
  ctx.lineWidth = 2;
  ctx.setLineDash([8, 6]);
  if (tool === 'plank' || tool === 'chain') {
    ctx.beginPath(); ctx.moveTo(start.x, start.y); ctx.lineTo(current.x, current.y); ctx.stroke();
    const len = Math.hypot(current.x - start.x, current.y - start.y);
    ctx.setLineDash([]);
    ctx.font = '700 13px "Segoe UI", system-ui, sans-serif';
    ctx.fillStyle = '#ffd23e'; ctx.textAlign = 'left';
    ctx.fillText(`${Math.round(len)} px`, current.x + 10, current.y - 8);
  } else if (tool === 'ball' || tool === 'wheel') {
    ctx.beginPath(); ctx.arc(start.x, start.y, size, 0, Math.PI * 2); ctx.stroke();
  } else if (tool === 'box') {
    ctx.strokeRect(start.x - size, start.y - size, size * 2, size * 2);
  }
  ctx.restore();
}
