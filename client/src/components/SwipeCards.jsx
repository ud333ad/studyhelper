import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { SWIPE } from '../data/constants.js';
import Icon from './Icon.jsx';

// Стопка карточек: потяни в сторону, чтобы «выкинуть»
export default function SwipeCards() {
  const [idx, setIdx] = useState(0);
  const [dx, setDx] = useState(0);
  const [dragging, setDragging] = useState(false);
  const [fly, setFly] = useState(0);
  const [hint, setHint] = useState(false);
  const x0 = useRef(0);

  useEffect(() => { const t = setTimeout(() => setHint(true), 2500); return () => clearTimeout(t); }, []);

  const throwCard = (dir) => {
    if (fly) return;
    setFly(dir);
    setTimeout(() => { setIdx((i) => i + 1); setFly(0); setDx(0); setHint(false); }, 300);
  };
  const down = (e) => { if (fly) return; x0.current = e.clientX; setDragging(true); e.currentTarget.setPointerCapture(e.pointerId); };
  const move = (e) => { if (dragging) setDx(e.clientX - x0.current); };
  const up = () => {
    if (!dragging) return;
    setDragging(false);
    if (Math.abs(dx) > 100) throwCard(dx > 0 ? 1 : -1); else setDx(0);
  };

  const styleFor = (k) => {
    if (k > 0) return { transform: `translateY(${k * 14}px) scale(${1 - k * 0.04})`, opacity: 0.9 };
    if (fly) return { transform: `translateX(${fly * 700}px) rotate(${fly * 25}deg)`, opacity: 0 };
    if (dx) return { transform: `translateX(${dx}px) rotate(${dx / 20}deg)` };
    return {};
  };

  const rest = SWIPE.slice(idx, idx + 3).map((s, k) => ({ s, k })).reverse();

  return (
    <>
      <div className="stack">
        {idx >= SWIPE.length ? (
          <div className="empty"><h3>Это все услуги</h3><br /><button className="btn" onClick={() => setIdx(0)}>Показать снова</button></div>
        ) : rest.map(({ s, k }) => (
          <div key={s.t}
            className={`swc${k === 0 && dragging ? ' drag' : ''}${k === 0 && hint && !dragging && !dx ? ' hint' : ''}`}
            style={styleFor(k)}
            {...(k === 0 ? { onPointerDown: down, onPointerMove: move, onPointerUp: up, onPointerCancel: up } : {})}>
            <div className="pic"><Icon name={s.ic} size={84} strokeWidth={1.4} /></div>
            <div className="txt"><span className="tag">{s.tag}</span><h3>{s.t}</h3><p>{s.d}</p><div className="pr">{s.p}</div></div>
          </div>
        ))}
      </div>
      <button className="btn ghost" onClick={() => throwCard(-1)}><Icon name="x" size={16} /> Выкинуть</button>{' '}
      <Link className="btn" to="/pricing">Заказать</Link>
      <div className="cnt">{idx < SWIPE.length ? `Карточка ${idx + 1} из ${SWIPE.length}` : ''}</div>
    </>
  );
}
