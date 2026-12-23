import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { SWIPE } from '../data/constants.js';
import Icon from './Icon.jsx';

// Десктоп: услуги «парят» на небе. Телефон: аккуратная сетка плиток (без абсолютного позиционирования).
const POS = [[15, 32], [44, 16], [76, 30], [24, 76], [54, 68], [84, 74]];
const SCALE = [1.1, 1, 1.15, 1, 1.1, .95];
const LINES = [[0, 1], [1, 2], [2, 5], [0, 3], [3, 4], [4, 5], [1, 4]];
const CLOUD = 'M40 104 A28 28 0 0 1 36 52 A34 34 0 0 1 98 34 A30 30 0 0 1 150 46 A32 32 0 0 1 162 104 Z';
const Q = '(max-width: 1020px)';

function useMobile() {
  const [m, setM] = useState(() => typeof window !== 'undefined' && window.matchMedia(Q).matches);
  useEffect(() => {
    const q = window.matchMedia(Q);
    const f = () => setM(q.matches);
    q.addEventListener('change', f);
    f();
    return () => q.removeEventListener('change', f);
  }, []);
  return m;
}

export default function SwipeCards() {
  const [sel, setSel] = useState(0);
  const mobile = useMobile();
  const info = useRef(null);
  const s = SWIPE[sel];

  const choose = (i) => {
    setSel(i);
    if (mobile) setTimeout(() => info.current?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 60);
  };

  return (
    <>
      {mobile ? (
        <div className="skygrid">
          {SWIPE.map((it, i) => (
            <button key={it.t} type="button" className={`mk${i === sel ? ' on' : ''}`} onClick={() => choose(i)} aria-pressed={i === sel}>
              <span className="cloud" aria-hidden="true">
                <svg viewBox="18 17 160 89" preserveAspectRatio="none"><path d={CLOUD} vectorEffect="non-scaling-stroke" /></svg>
              </span>
              <span className="star" aria-hidden="true"><i /></span>
              <Icon name={it.ic} size={18} />
              <span className="mt">{it.t}</span>
            </button>
          ))}
        </div>
      ) : (
        <div className="sky">
          <svg className="lines" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
            {LINES.map(([a, b]) => (
              <line key={`${a}-${b}`} x1={POS[a][0]} y1={POS[a][1]} x2={POS[b][0]} y2={POS[b][1]} vectorEffect="non-scaling-stroke" />
            ))}
          </svg>
          {SWIPE.map((it, i) => (
            <button
              key={it.t}
              type="button"
              className={`sk${i === sel ? ' on' : ''}`}
              style={{ left: `${POS[i][0]}%`, top: `${POS[i][1]}%`, '--s': SCALE[i], '--d': `${i * 0.9}s` }}
              onClick={() => choose(i)}
              aria-pressed={i === sel}
            >
              <span className="cloud" aria-hidden="true"><svg viewBox="18 17 160 89"><path d={CLOUD} /></svg></span>
              <span className="star" aria-hidden="true"><i /></span>
              <span className="lbl"><Icon name={it.ic} size={20} /><b>{it.t}</b></span>
            </button>
          ))}
        </div>
      )}

      <div className="skinfo" key={s.t} ref={info}>
        <span className="tag">{s.tag}</span>
        <h3>{s.t}</h3>
        <p>{s.d}</p>
        <div className="pr">{s.p}</div>
        <Link className="btn" to="/pricing">Заказать</Link>
      </div>
    </>
  );
}