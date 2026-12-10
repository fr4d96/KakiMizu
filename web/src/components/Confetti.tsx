import { useEffect, useRef } from 'react';

/** Burst of droplets + stars. Re-fires whenever `fire` changes to a new non-zero value. */
export function Confetti({ fire }: { fire: number }) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    if (!fire) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const c = ref.current;
    if (!c) return;
    const ctx = c.getContext('2d');
    if (!ctx) return;
    const dpr = window.devicePixelRatio || 1;
    c.width = innerWidth * dpr;
    c.height = innerHeight * dpr;
    ctx.scale(dpr, dpr);

    const colors = ['#6fe3ff', '#3fb8ff', '#ff8f7d', '#fff6a8', '#7dffb2', '#c9a7ff'];
    const parts = Array.from({ length: 140 }, () => ({
      x: innerWidth / 2,
      y: innerHeight * 0.38,
      vx: (Math.random() - 0.5) * 14,
      vy: -Math.random() * 14 - 4,
      r: 4 + Math.random() * 5,
      rot: Math.random() * Math.PI,
      vr: (Math.random() - 0.5) * 0.3,
      color: colors[(Math.random() * colors.length) | 0],
      star: Math.random() < 0.35,
    }));

    let raf = 0;
    const t0 = performance.now();
    const tick = (t: number) => {
      const age = (t - t0) / 1000;
      ctx.clearRect(0, 0, innerWidth, innerHeight);
      ctx.globalAlpha = Math.max(0, 1 - Math.max(0, age - 1.8) / 1.2);
      for (const p of parts) {
        p.vy += 0.35;
        p.vx *= 0.99;
        p.x += p.vx;
        p.y += p.vy;
        p.rot += p.vr;
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.fillStyle = p.color;
        ctx.beginPath();
        if (p.star) {
          for (let i = 0; i < 8; i++) {
            const rr = i % 2 ? p.r * 0.45 : p.r;
            const a = (i * Math.PI) / 4;
            ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
          }
        } else {
          // droplet
          ctx.moveTo(0, -p.r * 1.3);
          ctx.bezierCurveTo(p.r, 0, p.r, p.r, 0, p.r);
          ctx.bezierCurveTo(-p.r, p.r, -p.r, 0, 0, -p.r * 1.3);
        }
        ctx.fill();
        ctx.restore();
      }
      if (age < 3) raf = requestAnimationFrame(tick);
      else ctx.clearRect(0, 0, innerWidth, innerHeight);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [fire]);

  return <canvas ref={ref} className="confetti" aria-hidden="true" />;
}
