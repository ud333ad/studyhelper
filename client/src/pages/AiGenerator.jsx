import { useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api.js';
import { AIT, TOPIC_TEMPLATES } from '../data/constants.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { rub } from '../utils/helpers.js';
import SectionHead from '../components/SectionHead.jsx';
import Icon from '../components/Icon.jsx';
import Reveal from '../components/Reveal.jsx';

export default function AiGenerator() {
  const { user, loading } = useAuth();
  const toast = useToast();
  const [t, setT] = useState('ref');
  const [n, setN] = useState(AIT.ref.def);
  const [spec, setSpec] = useState('');
  const [topic, setTopic] = useState('');
  const [notes, setNotes] = useState('');
  const [busy, setBusy] = useState(false);
  const c = AIT[t];

  const suggest = () => {
    const s = spec.trim() || 'выбранной специальности';
    setTopic(TOPIC_TEMPLATES[(Math.random() * TOPIC_TEMPLATES.length) | 0].replace('{s}', s));
  };

  const pay = async () => {
    if (topic.trim().length < 5) return toast('Укажите тему (минимум 5 символов)');
    setBusy(true);
    try {
      const { url } = await api('/api/ai/jobs', { method: 'POST', body: { type: t, pages: n, topic, specialty: spec, notes } });
      window.location.href = url;
    } catch (e) { toast(e.message); setBusy(false); }
  };

  return (
    <div className="wrap">
      <SectionHead eyebrow="ИИ-генератор" title="Проект с помощью ИИ" sub="Укажите тему и объём, оплатите небольшую сумму — и через пару минут получите основу работы" />
      {!loading && !user ? (
        <Reveal className="panel center">
          <h3>Войдите, чтобы создать проект</h3><br />
          <Link className="btn" to="/auth">Войти / Регистрация</Link>
        </Reveal>
      ) : (
        <Reveal className="panel">
          <div className="calc">
            <div>
              <h4>Тип работы</h4>
              <div className="chips">
                {Object.entries(AIT).map(([k, v]) => (
                  <button key={k} type="button" className={`chip${k === t ? ' on' : ''}`} onClick={() => { setT(k); setN(AIT[k].def); }}>{v.n}</button>
                ))}
              </div>
              <h4>Специальность</h4>
              <input value={spec} onChange={(e) => setSpec(e.target.value)} placeholder="Например: Экономика" />
              <h4>Тема</h4>
              <input value={topic} onChange={(e) => setTopic(e.target.value)} placeholder="Введите свою тему" maxLength={200} />
              <button type="button" className="chip" onClick={suggest}><Icon name="bulb" size={16} /> Подобрать тему</button>
              <h4>Объём: <b>{n} {c.unit}</b></h4>
              <input type="range" min={c.min} max={c.max} value={n} onChange={(e) => setN(+e.target.value)} />
              <h4>Пожелания (необязательно)</h4>
              <textarea rows="3" maxLength={400} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Например: упор на практическую часть, примеры по России" />
            </div>
            <div className="res">
              <small>Стоимость генерации</small>
              <div className="big">{rub(c.base + c.per * n)}</div>
              <ul className="incl">
                <li>✔ План и полный текст по разделам</li>
                <li>✔ Скачивание в Word (.doc)</li>
                <li>✔ Результат сохраняется в вашем профиле</li>
              </ul>
              <button type="button" className="btn" onClick={pay} disabled={busy}><Icon name="card" size={18} /> Оплатить и сгенерировать</button>
              <p className="note" style={{ marginTop: 12, color: '#c9d8e4', position: 'relative' }}>Оплата через ЮKassa: карты российских банков и другие способы, включённые в магазине. Цену дополнительно проверяет сервер.</p>
            </div>
          </div>
        </Reveal>
      )}
      <p className="note center" style={{ marginTop: 20 }}>Текст создаёт нейросеть: это черновик и основа для самостоятельной работы. Проверяйте факты и источники и соблюдайте правила своего вуза.</p>
    </div>
  );
}
