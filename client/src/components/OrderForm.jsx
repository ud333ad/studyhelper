import { useEffect, useRef, useState } from 'react';
import { api } from '../api.js';
import { SERVICES } from '../data/constants.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { confetti } from '../utils/helpers.js';
import Reveal from './Reveal.jsx';

export default function OrderForm({ prefill }) {
  const { user } = useAuth();
  const toast = useToast();
  const box = useRef(null);
  const [f, setF] = useState({ name: '', contact: '', type: SERVICES[0], details: '' });
  const [estimate, setEstimate] = useState(undefined);
  const [calc, setCalc] = useState(null);
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setF((s) => ({ ...s, [k]: e.target.value }));

  useEffect(() => {
    if (user) setF((s) => ({ ...s, name: s.name || `${user.first} ${user.last}`, contact: s.contact || user.email }));
  }, [user]);

  useEffect(() => {
    if (!prefill) return;
    setF((s) => ({ ...s, type: prefill.type, details: prefill.text }));
    setEstimate(prefill.estimate);
    setCalc(prefill.calc || null);
    box.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }, [prefill]);

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      await api('/api/orders', { method: 'POST', body: { ...f, estimate, calc: calc && calc.typeName === f.type ? calc : undefined } });
      toast('Заказ принят! Мы свяжемся с вами.');
      confetti();
      setF((s) => ({ ...s, details: '' }));
      setCalc(null); setEstimate(undefined);
    } catch (err) { toast(err.message); }
    setBusy(false);
  };

  return (
    <Reveal className="panel">
      <div ref={box}>
        <span className="eyebrow">Заявка</span>
        <h3>Быстрый заказ</h3>
        <form onSubmit={submit} style={{ marginTop: 12 }}>
          <input placeholder="Имя" required value={f.name} onChange={set('name')} />
          <input placeholder="Telegram или почта" required value={f.contact} onChange={set('contact')} />
          <select value={f.type} onChange={set('type')}>
            {[...new Set([f.type, ...SERVICES])].map((s) => <option key={s}>{s}</option>)}
          </select>
          <textarea rows="3" placeholder="Тема, объём, срок" value={f.details} onChange={set('details')} />
          <button className="btn" disabled={busy}>Отправить заказ</button>
        </form>
      </div>
    </Reveal>
  );
}
