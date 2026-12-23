export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
export const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
export const rub = (n) => `${Number(n).toLocaleString('ru-RU')} ₽`;

export function confetti() {
  const cv = document.createElement('canvas');
  cv.id = 'cf'; cv.width = innerWidth; cv.height = innerHeight;
  document.body.append(cv);
  const c = cv.getContext('2d');
  const colors = ['#87ceeb', '#2a9fd6', '#12304a', '#f5b301', '#ffffff'];
  const parts = Array.from({ length: 140 }, () => ({
    x: innerWidth / 2, y: innerHeight * 0.6, vx: (Math.random() - 0.5) * 16, vy: -Math.random() * 16 - 4,
    s: Math.random() * 8 + 4, c: colors[(Math.random() * 5) | 0], a: Math.random() * 6, va: (Math.random() - 0.5) * 0.4
  }));
  let f = 0;
  (function loop() {
    c.clearRect(0, 0, cv.width, cv.height);
    parts.forEach((p) => {
      p.vy += 0.35; p.x += p.vx; p.y += p.vy; p.a += p.va;
      c.save(); c.translate(p.x, p.y); c.rotate(p.a); c.fillStyle = p.c; c.fillRect(-p.s / 2, -p.s / 4, p.s, p.s / 2); c.restore();
    });
    if (++f < 150) requestAnimationFrame(loop); else cv.remove();
  })();
}
