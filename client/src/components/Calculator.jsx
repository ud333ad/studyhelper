import { useEffect, useState } from 'react';
import { CALC, DEAD, EXTRAS, tgStart, calcBase, roundPrice } from '../data/constants.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useCountUp } from '../hooks/useCountUp.js';
import Reveal from './Reveal.jsx';
import Icon from './Icon.jsx';

export default function Calculator({ onOrder, pick: picked }) {
  const { user } = useAuth();
  const [t, setT] = useState('kurs');
  const [n, setN] = useState(CALC.kurs.def);
  const [d, setD] = useState(0);
  const [x, setX] = useState({});

  useEffect(() => { if (picked) { setT(picked.type); setN(CALC[picked.type].def); } }, [picked]);

  const c = CALC[t], mult = DEAD[d][1];
  const basePrice = calcBase(t, n);
  const ex = EXTRAS.filter((e) => x[e.id] && e.types.includes(t));
  const total = basePrice * mult + ex.reduce((a, e) => a + e.price, 0);
  const dp = user?.discount || 0;
  const fin = roundPrice(total * (1 - dp / 100));
  const shown = useCountUp(fin);

  const pick = (k) => { setT(k); setN(CALC[k].def); };
  const order = () => onOrder({
    type: c.n, estimate: fin,
    calc: { typeName: c.n, volume: n, unit: c.unit, deadline: DEAD[d][0], mult, extras: ex.map((e) => e.label), estimate: fin, discount: dp },
    text: `Расчёт: ${c.n}, ${n} ${c.unit}, срок: ${DEAD[d][0]}${ex.length ? ', допы: ' + ex.map((e) => e.label).join(', ') : ''}. Ориентир по цене: ${fin} ₽`
  });

  return (
    <Reveal className="panel">
      <div className="calc">
        <div>
          <h4>Тип работы</h4>
          <div className="chips">
            {Object.entries(CALC).map(([k, v]) => (
              <button key={k} type="button" className={`chip${k === t ? ' on' : ''}`} onClick={() => pick(k)}><Icon name={v.ic} size={16} /> {v.n}</button>
            ))}
          </div>
          <h4>Объём: <b>{n} {c.unit}</b></h4>
          <input type="range" min={c.min} max={c.max} value={n} onChange={(e) => setN(+e.target.value)} />
          <h4>Срок сдачи</h4>
          <div className="seg">
            {DEAD.map((v, i) => (
              <button key={v[0]} type="button" className={i === d ? 'on' : ''} onClick={() => setD(i)}>
                {v[0]}{v[1] > 1 && <><br /><small>×{v[1]}</small></>}
              </button>
            ))}
          </div>
          <h4>Дополнительно</h4>
          {EXTRAS.filter((e) => e.types.includes(t)).map((e) => (
            <div key={e.id} className={`ext${x[e.id] ? ' on' : ''}`} onClick={() => setX((s) => ({ ...s, [e.id]: !s[e.id] }))}>
              <span>{e.label}</span><em>+{e.price} ₽</em><i className="tg" />
            </div>
          ))}
        </div>
        <div className="res">
          <small>Примерная стоимость</small>
          <div className="big">{shown.toLocaleString('ru-RU')} ₽</div>
          <div className="bd">
            <div><span>{c.n}, {n} {c.unit}</span><span>{Math.round(basePrice)} ₽</span></div>
            {mult > 1 && <div><span>Срочность {DEAD[d][0]}</span><span>×{mult}</span></div>}
            {ex.map((e) => <div key={e.id}><span>{e.label}</span><span>+{e.price} ₽</span></div>)}
            {dp > 0 && <div><span>Реферальная скидка {dp}%</span><span>−{Math.round(total * dp / 100)} ₽</span></div>}
            <div><span>Бесплатные правки</span><span>2</span></div>
          </div>
          <button type="button" className="btn" onClick={order}>Заказать по этой цене →</button>
          <a className="btn t" target="_blank" rel="noreferrer" href={tgStart(`c_${t}_${n}_${d}_${EXTRAS.reduce((a, e, i) => a + (ex.includes(e) ? 1 << i : 0), 0)}`)}><Icon name="send" size={17} /> Заказать / обсудить в Telegram</a>
          <p className="note" style={{ marginTop: 12, color: '#c9d8e4', position: 'relative' }}>Итоговая цена уточняется после просмотра задания.</p>
        </div>
      </div>
    </Reveal>
  );
}