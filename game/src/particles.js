// Gravity Forge — particles, floating texts and screen shake.
// Pure visual effects: sparks, smoke, confetti, dust puffs and score popups.
// Nothing here touches the physics world.
export class Particles {
  constructor() {
    this.list = [];
    this.texts = [];
    this.shake = 0;
  }
  burst(x, y, count, colors, speed, life, size, gravity = 500, kind = 'spark') {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const v = speed * (0.3 + Math.random() * 0.7);
      this.list.push({
        kind, x, y,
        vx: Math.cos(a) * v, vy: Math.sin(a) * v - speed * 0.25,
        life: life * (0.6 + Math.random() * 0.4), maxLife: life,
        size: size * (0.6 + Math.random() * 0.8),
        color: colors[(Math.random() * colors.length) | 0],
        gravity, spin: (Math.random() - 0.5) * 12, angle: Math.random() * Math.PI * 2,
      });
    }
  }
  explosion(x, y) {
    this.burst(x, y, 26, ['#ffb02e', '#ff7a1a', '#ffd23e', '#fff3c4'], 420, 0.7, 5, 600);
    this.burst(x, y, 14, ['#8a93a6', '#5b6478', '#3a4152'], 160, 1.1, 9, -60, 'smoke');
    this.burst(x, y, 10, ['#ffffff', '#ffe08a'], 700, 0.35, 3, 300);
    this.shake = Math.max(this.shake, 14);
  }
  confetti(x, y) {
    this.burst(x, y, 60, ['#ff5d73', '#ffd23e', '#4ecdc4', '#8fb4ff', '#b388ff', '#37c978'], 380, 1.6, 6, 320, 'confetti');
  }
  dust(x, y, n = 6) {
    this.burst(x, y, n, ['#c9b18a', '#b39b72'], 90, 0.6, 7, -40, 'smoke');
  }
  trail(x, y, color) {
    this.list.push({
      kind: 'spark', x, y, vx: 0, vy: 0, life: 0.3, maxLife: 0.3,
      size: 4, color, gravity: 0, spin: 0, angle: 0,
    });
  }
  popup(x, y, text, color = '#ffd23e') {
    this.texts.push({ x, y, text, color, life: 1.2, maxLife: 1.2 });
  }
  update(dt) {
    for (const p of this.list) {
      p.life -= dt;
      p.vy += p.gravity * dt;
      p.x += p.vx * dt; p.y += p.vy * dt;
      p.vx *= (1 - 1.6 * dt); p.vy *= (1 - 0.4 * dt);
      p.angle += p.spin * dt;
    }
    this.list = this.list.filter((p) => p.life > 0);
    for (const t of this.texts) { t.life -= dt; t.y -= 34 * dt; }
    this.texts = this.texts.filter((t) => t.life > 0);
    if (this.shake > 0) this.shake = Math.max(0, this.shake - dt * 34);
  }
  draw(ctx) {
    for (const p of this.list) {
      const a = Math.max(0, p.life / p.maxLife);
      ctx.globalAlpha = a;
      if (p.kind === 'confetti') {
        ctx.save();
        ctx.translate(p.x, p.y); ctx.rotate(p.angle);
        ctx.fillStyle = p.color;
        ctx.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2);
        ctx.restore();
      } else if (p.kind === 'smoke') {
        ctx.fillStyle = p.color;
        ctx.beginPath(); ctx.arc(p.x, p.y, p.size * (1.6 - a * 0.6), 0, Math.PI * 2); ctx.fill();
      } else {
        ctx.fillStyle = p.color;
        ctx.beginPath(); ctx.arc(p.x, p.y, p.size * a + 0.5, 0, Math.PI * 2); ctx.fill();
      }
    }
    ctx.globalAlpha = 1;
    for (const t of this.texts) {
      const a = Math.max(0, t.life / t.maxLife);
      ctx.globalAlpha = a;
      ctx.font = '900 22px "Segoe UI", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(16,24,43,0.9)';
      ctx.strokeText(t.text, t.x, t.y);
      ctx.fillStyle = t.color;
      ctx.fillText(t.text, t.x, t.y);
    }
    ctx.globalAlpha = 1;
  }
}
