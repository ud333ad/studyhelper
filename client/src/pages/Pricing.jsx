import { useRef, useState } from 'react';
import SectionHead from '../components/SectionHead.jsx';
import Calculator from '../components/Calculator.jsx';
import Plans from '../components/Plans.jsx';
import OrderForm from '../components/OrderForm.jsx';
import Reveal from '../components/Reveal.jsx';
import Icon from '../components/Icon.jsx';
import { TG_BOT } from '../data/constants.js';

const TERMS = [
  ['card', 'Оплата', 'Предоплата 30%, остальное после согласования'],
  ['pen', 'Правки', 'Бесплатно по условиям тарифа'],
  ['gift', 'Скидки', 'Реферальная скидка применяется автоматически'],
  ['clock', 'Сроки', 'Точная цена зависит от объёма и срока']
];

export default function Pricing() {
  const [prefill, setPrefill] = useState(null);
  const [pick, setPick] = useState(null);
  const calcRef = useRef(null);

  const choose = (type) => {
    setPick({ type, k: Date.now() });
    calcRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <div className="wrap">
      <SectionHead eyebrow="Прайс" title="Тарифы" sub="Цены «от» совпадают с калькулятором при минимальном объёме" />
      <Plans onPick={choose} />

      <div ref={calcRef} style={{ scrollMarginTop: 90 }}>
        <SectionHead eyebrow="Калькулятор" title="Рассчитайте стоимость" sub="Выберите параметры — цена обновится сразу" />
        <Calculator pick={pick} onOrder={(p) => setPrefill({ ...p, k: Date.now() })} />
      </div>

      <Reveal className="panel">
        <span className="eyebrow">Условия</span>
        <h3>Договорённости</h3>
        <div className="terms">
          {TERMS.map(([ic, t, d]) => <div className="term" key={t}><Icon name={ic} size={22} /><b>{t}</b><span>{d}</span></div>)}
        </div>
        <a className="btn" target="_blank" rel="noreferrer" href={TG_BOT}><Icon name="send" size={17} /> Написать в Telegram-бот</a>
      </Reveal>

      <OrderForm prefill={prefill} />
    </div>
  );
}
