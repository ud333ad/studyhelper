import { CALC, PLAN_INFO, calcBase, roundPrice } from '../data/constants.js';
import Reveal from './Reveal.jsx';
import Icon from './Icon.jsx';

const fmt = (n) => n.toLocaleString('ru-RU');

// Тарифы строятся из тех же данных, что и калькулятор: цены не могут разойтись
export default function Plans({ onPick }) {
  return (
    <div className="plans">
      {Object.entries(CALC).map(([k, c], i) => {
        const info = PLAN_INFO[k];
        return (
          <Reveal key={k} tilt className={`plan${info.hot ? ' hot' : ''}`} delay={(i % 3) * 90}>
            {info.hot && <span className="hotb"><Icon name="flame" size={13} /> Хит</span>}
            <div className="pic"><Icon name={c.ic} size={30} /></div>
            <h3>{c.n}</h3>
            <div className="from">от <b>{fmt(roundPrice(calcBase(k, c.min)))} ₽</b></div>
            <div className="typ">{c.def} {c.unit} ≈ {fmt(roundPrice(calcBase(k, c.def)))} ₽</div>
            <ul>
              <li>{c.min}–{c.max} {c.unit}</li>
              {info.items.map((x) => <li key={x}>{x}</li>)}
              <li>Срочно за 24 часа: ×2</li>
            </ul>
            <button type="button" className="btn ghost sm" onClick={() => onPick(k)}>Рассчитать точнее</button>
          </Reveal>
        );
      })}
    </div>
  );
}
