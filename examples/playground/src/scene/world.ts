/**
 * Draw a procedural "world" (a little night sky) whose every feature is derived,
 * in order, from a stream of uniform floats in [0, 1). Because the drawing is a
 * pure function of that float sequence, two generators that emit the same
 * sequence — a seedable library PRNG given the same seed — produce a
 * pixel-identical scene, while an unseedable generator (Math.random) produces a
 * different one every time. That contrast is the whole point of pillar ①.
 */

const STAR_COUNT = 320;
const PLANET_COUNT = 5;

export function drawWorld(ctx: CanvasRenderingContext2D, w: number, h: number, next: () => number): void {
  // Deep-space background gradient (fixed colors so the scene reads the same in
  // either page theme — it is a "world," not a UI surface).
  const sky = ctx.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0, '#0a0f26');
  sky.addColorStop(1, '#161d42');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h);

  // Distant stars.
  for (let i = 0; i < STAR_COUNT; i++) {
    const x = next() * w;
    const y = next() * h;
    const r = 0.3 + next() * 1.7;
    const alpha = 0.25 + next() * 0.75;
    const bluish = next() > 0.85;
    ctx.globalAlpha = alpha;
    ctx.fillStyle = bluish ? '#bcd2ff' : '#ffffff';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // A few planets, each with a seed-derived hue and, sometimes, a ring.
  for (let i = 0; i < PLANET_COUNT; i++) {
    const x = next() * w;
    const y = next() * h;
    const r = 10 + next() * 32;
    const hue = Math.floor(next() * 360);
    const glow = ctx.createRadialGradient(x - r * 0.3, y - r * 0.3, r * 0.1, x, y, r);
    glow.addColorStop(0, `hsl(${hue}, 82%, 72%)`);
    glow.addColorStop(1, `hsl(${hue}, 68%, 30%)`);
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();

    if (next() > 0.55) {
      ctx.strokeStyle = `hsla(${hue}, 60%, 68%, 0.55)`;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.ellipse(x, y, r * 1.7, r * 0.55, next() * Math.PI, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
}
