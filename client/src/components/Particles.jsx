import { useEffect, useRef } from 'react';

// Плавающие точки с линиями на фоне первого экрана
export default function Particles() {
  const ref = useRef(null);
  useEffect(() => {
    if (matchMedia('(max-width: 860px), (prefers-reduced-motion: reduce)').matches) return undefined;
    const cv = ref.current, c = cv.getContext('2d'), host = cv.parentElement;
    let raf;
    const size = () => { cv.width = host.clientWidth; cv.height = host.clientHeight; };
    size();
    const n = Math.min(60, Math.floor(cv.width / 22));
    const P = Array.from({ length: n }, () => ({
      x: Math.random() * cv.width, y: Math.random() * cv.height,
      vx: (Math.random() - 0.5) * 0.5, vy: (Math.random() - 0.5) * 0.5, r: Math.random() * 2.5 + 1
    }));
    const loop = () => {
      c.clearRect(0, 0, cv.width, cv.height);
      P.forEach((p, i) => {
        p.x += p.vx; p.y += p.vy;
        if (p.x < 0 || p.x > cv.width) p.vx *= -1;
        if (p.y < 0 || p.y > cv.height) p.vy *= -1;
        c.beginPath(); c.fillStyle = 'rgba(42,159,214,.55)'; c.arc(p.x, p.y, p.r, 0, 7); c.fill();
        for (let j = i + 1; j < P.length; j++) {
          const q = P[j], d = Math.hypot(p.x - q.x, p.y - q.y);
          if (d < 110) {
            c.strokeStyle = `rgba(42,159,214,${0.25 * (1 - d / 110)})`;
            c.beginPath(); c.moveTo(p.x, p.y); c.lineTo(q.x, q.y); c.stroke();
          }
        }
      });
      raf = requestAnimationFrame(loop);
    };
    loop();
    window.addEventListener('resize', size);
    return () => { cancelAnimationFrame(raf); window.removeEventListener('resize', size); };
  }, []);
  return <canvas ref={ref} />;
}
