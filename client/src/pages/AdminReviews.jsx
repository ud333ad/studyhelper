import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api.js';
import { useToast } from '../context/ToastContext.jsx';
import SectionHead from '../components/SectionHead.jsx';

const ST = { pending: 'На проверке', published: 'Опубликован', hidden: 'Скрыт' };
const FILTERS = [['all', 'Все'], ['pending', 'На проверке'], ['published', 'Опубликованные'], ['hidden', 'Скрытые']];

export default function AdminReviews() {
  const toast = useToast();
  const [items, setItems] = useState(null);
  const [denied, setDenied] = useState(false);
  const [filter, setFilter] = useState('all');

  const load = useCallback(() => api('/api/admin/reviews').then((r) => setItems(r.reviews))
    .catch((e) => { if (e.status === 401 || e.status === 403) setDenied(true); else toast(e.message); }), [toast]);
  useEffect(() => { load(); }, [load]);

  const act = async (fn, msg) => { try { await fn(); toast(msg); await load(); } catch (e) { toast(e.message); } };
  const setStatus = (id, status, msg) => act(() => api(`/api/admin/reviews/${id}`, { method: 'PATCH', body: { status } }), msg);
  const remove = (id) => window.confirm('Удалить отзыв насовсем? Клиент сможет оставить новый по этому заказу.') && act(() => api(`/api/admin/reviews/${id}`, { method: 'DELETE' }), 'Удалено');

  if (denied) return <div className="wrap"><div className="panel center"><h3>Нет доступа</h3><br /><Link className="btn" to="/auth">Войти</Link></div></div>;
  if (!items) return <div className="wrap"><p className="note center">Загрузка…</p></div>;

  const list = items.filter((r) => filter === 'all' || r.status === filter);
  const pending = items.filter((r) => r.status === 'pending').length;

  return (
    <div className="wrap">
      <SectionHead eyebrow="Админ" title="Отзывы" sub={pending ? `Ждут проверки: ${pending}` : 'Скрывайте всё, что не хотите показывать на сайте'} />
      <p className="center"><Link className="o" to="/admin">← К заказам</Link></p>
      <div className="chips" style={{ justifyContent: 'center', marginTop: 14 }}>
        {FILTERS.map(([k, n]) => <button key={k} type="button" className={`chip${filter === k ? ' on' : ''}`} onClick={() => setFilter(k)}>{n}</button>)}
      </div>
      {list.length === 0 && <p className="note center" style={{ marginTop: 24 }}>Ничего нет</p>}
      {list.map((r) => (
        <div className="panel" key={r.id}>
          <div className="li">
            <span><b>{r.name}</b> · {r.spec}<br /><small>заказ #{r.orderId} · {r.createdAt}</small></span>
            <span className="badge">{ST[r.status] || r.status}</span>
          </div>
          <div className="stars">{'★'.repeat(r.stars)}<i>{'★'.repeat(5 - r.stars)}</i></div>
          {r.text ? <p style={{ whiteSpace: 'pre-wrap' }}>«{r.text}»</p> : <p className="note">Без текста</p>}
          <div className="oact">
            {r.status !== 'published' && <button type="button" className="btn sm" onClick={() => setStatus(r.id, 'published', 'Опубликовано')}>Опубликовать</button>}
            {r.status !== 'hidden' && <button type="button" className="btn ghost sm" onClick={() => setStatus(r.id, 'hidden', 'Скрыто с сайта')}>Скрыть</button>}
            <button type="button" className="chip" onClick={() => remove(r.id)}>Удалить</button>
          </div>
        </div>
      ))}
    </div>
  );
}