import { useState } from 'react';
import { Link } from 'react-router-dom';
import SectionHead from '../components/SectionHead.jsx';
import Reveal from '../components/Reveal.jsx';
import Icon from '../components/Icon.jsx';
import { DEMOS, TOPIC_TEMPLATES } from '../data/constants.js';

const SPECS = ['Экономика', 'Юриспруденция', 'Программирование', 'Психология', 'Медицина', 'Маркетинг'];

export default function Examples() {
  const [spec, setSpec] = useState('');
  const [kind, setKind] = useState('Курсовая');
  const [topics, setTopics] = useState([]);

  const generate = (s = spec) => {
    const name = s.trim() || 'выбранной специальности';
    const pick = [...TOPIC_TEMPLATES].sort(() => Math.random() - 0.5).slice(0, 5);
    setTopics(pick.map((t) => `${kind}: ${t.replace('{s}', name)}`));
  };

  return (
    <div className="wrap">
      <SectionHead eyebrow="Портфолио" title="Примеры работ" sub="Так выглядят типичные задания" />
      <div className="grid">
        {DEMOS.map(([ic, kindName, title, info], i) => (
          <Reveal key={title} tilt className="demo" delay={(i % 3) * 90}>
            <div className="ic"><Icon name={ic} size={28} /></div><h4>{kindName}</h4><h3>{title}</h3><small>{info}</small>
          </Reveal>
        ))}
      </div>

      <Reveal className="panel" style={{ marginTop: 50 }}>
        <span className="eyebrow">Генератор</span>
        <h3>Подберём тему под вашу специальность</h3>
        <p style={{ color: 'var(--gray)', marginBottom: 14 }}>Введите направление или выберите из списка.</p>
        <div className="chips">
          {SPECS.map((c) => <button key={c} type="button" className="chip" onClick={() => { setSpec(c); generate(c); }}>{c}</button>)}
        </div>
        <label>Специальность</label>
        <input value={spec} onChange={(e) => setSpec(e.target.value)} placeholder="Например: Экономика" />
        <label>Тип работы</label>
        <select value={kind} onChange={(e) => setKind(e.target.value)}>
          <option>Курсовая</option><option>Реферат</option><option>Доклад</option><option>ИП</option>
        </select>
        <button className="btn" onClick={() => generate()}><Icon name="spark" size={18} /> Сгенерировать темы</button>
        <div style={{ marginTop: 18 }}>
          {topics.map((t, i) => (
            <div key={t} className="topic" style={{ animationDelay: `${i * 80}ms` }}>
              <span>{t}</span><Link className="btn sm" to="/pricing">Заказать</Link>
            </div>
          ))}
        </div>
      </Reveal>
      <div className="center" style={{ marginTop: 30 }}><Link className="btn" to="/pricing">Заказать работу →</Link></div>
    </div>
  );
}
