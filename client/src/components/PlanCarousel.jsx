import { useState } from 'react';
import { PLANS } from '../data/constants.js';

export default function PlanCarousel() {
  const [i, setI] = useState(0);
  return (
    <>
      <div className="carousel">
        {PLANS.map((p, j) => (
          <div key={p.name} className={`slide ${j < i ? 'past' : j === i ? '' : j === i + 1 ? 'next' : 'far'}`}>
            {p.hot && <span className="hot">🔥 Хит</span>}
            <h3>{p.name}</h3>
            <div className="price">{p.price}</div>
            <ul>{p.list.map((x) => <li key={x}>✔ {x}</li>)}</ul>
          </div>
        ))}
      </div>
      <div className="ctl">
        <button className="btn ghost sm" onClick={() => setI((v) => Math.max(0, v - 1))}>←</button>
        <button className="btn ghost sm" onClick={() => setI((v) => Math.min(PLANS.length - 1, v + 1))}>→</button>
      </div>
    </>
  );
}
