import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api.js';
import { useToast } from '../context/ToastContext.jsx';
import SectionHead from '../components/SectionHead.jsx';

const STATUS_RU = { new: 'Новый', accepted: 'Принят', in_progress: 'В работе', done: 'Готово' };
const FILTERS = [['all', 'Все'], ['new', 'Новые'], ['in_progress', 'В работе'], ['edits', 'Правки'], ['done', 'Готовые']];
const size = (b) => (b > 1048576 ? `${(b / 1048576).toFixed(1)} МБ` : `${Math.max(1, Math.round(b / 1024))} КБ`);

export default function Admin() {
  const toast = useToast();
  const [orders, setOrders] = useState(null);
  const [denied, setDenied] = useState(false);
  const [filter, setFilter] = useState('all');
  const [busy, setBusy] = useState(0);

  const load = useCallback(() => api('/api/admin/orders').then((r) => setOrders(r.orders)).catch((e) => { if (e.status === 401 || e.status === 403) setDenied(true); else toast(e.message); }), [toast]);
  useEffect(() => { load(); }, [load]);

  const act = async (fn, okMsg) => { try { await fn(); if (okMsg) toast(okMsg); await load(); } catch (e) { toast(e.message); } };
  const setStatus = (id, status) => act(() => api(`/api/admin/orders/${id}`, { method: 'PATCH', body: { status } }), 'Статус обновлён');
  const addEdits = (o) => act(() => api(`/api/admin/orders/${o.id}`, { method: 'PATCH', body: { editsTotal: o.editsTotal + 1 } }), 'Добавлена ещё одна правка');
  const doneEdit = (id) => act(() => api(`/api/admin/edits/${id}/done`, { method: 'POST' }), 'Клиенту отправлено уведомление');
  const delFile = (id) => window.confirm('Удалить файл?') && act(() => api(`/api/admin/files/${id}`, { method: 'DELETE' }));
  const upload = async (o, file) => {
    if (!file) return;
    if (file.size > 30 * 1048576) return toast('Файл больше 30 МБ');
    setBusy(o.id);
    try {
      const r = await fetch(`/api/admin/orders/${o.id}/files?name=${encodeURIComponent(file.name)}`, {
        method: 'PUT', credentials: 'same-origin', headers: { 'Content-Type': 'application/octet-stream' }, body: file
      });
      if (!r.ok) throw new Error((await r.json().catch(() => ({}))).error || `Ошибка ${r.status}`);
      toast('Файл загружен, клиент уведомлён');
      await load();
    } catch (e) { toast(e.message); }
    setBusy(0);
  };

  if (denied) return <div className="wrap"><div className="panel center"><h3>Нет доступа</h3><p className="note">Войдите с почтой, указанной в ADMIN_EMAILS.</p><br /><Link className="btn" to="/auth">Войти</Link></div></div>;
  if (!orders) return <div className="wrap"><p className="note center">Загрузка…</p></div>;

  const openEdits = orders.filter((o) => o.edits.some((e) => e.status === 'open')).length;
  const list = orders.filter((o) => filter === 'all' || (filter === 'edits' ? o.edits.some((e) => e.status === 'open') : o.status === filter));

  return (
    <div className="wrap">
      <SectionHead eyebrow="Админ" title="Заказы" sub={openEdits ? `Запросов на правку: ${openEdits}` : 'Загружайте готовые файлы и отвечайте на правки'} />
      <div className="chips" style={{ justifyContent: 'center' }}>
        {FILTERS.map(([k, n]) => <button key={k} type="button" className={`chip${filter === k ? ' on' : ''}`} onClick={() => setFilter(k)}>{n}{k === 'edits' && openEdits ? ` (${openEdits})` : ''}</button>)}
      </div>

      {list.length === 0 && <p className="note center" style={{ marginTop: 24 }}>Ничего нет</p>}
      {list.map((o) => (
        <div className="panel" key={o.id}>
          <div className="li">
            <span><b>#{o.id} {o.type}</b>{o.source === 'telegram' && ' ✈️'}<br /><small>{o.createdAt} · {o.name} · {o.contact}{o.userEmail ? ` · ${o.userEmail}` : ' · без аккаунта'}{o.estimate ? ` · ~${o.estimate} ₽` : ''}</small></span>
            <select value={o.status} onChange={(e) => setStatus(o.id, e.target.value)} style={{ width: 'auto', margin: 0 }}>
              {Object.entries(STATUS_RU).map(([k, n]) => <option key={k} value={k}>{n}</option>)}
            </select>
          </div>
          {o.details && <p className="note" style={{ margin: '8px 0', whiteSpace: 'pre-wrap' }}>{o.details}</p>}

          <div className="ofiles">
            {o.files.map((f) => (
              <span className="ofile" key={f.id}>
                <a href={`/api/my/files/${f.id}`} download>{f.name}</a><small>{size(f.size)}</small>
                <button type="button" className="chip" onClick={() => delFile(f.id)}>✕</button>
              </span>
            ))}
          </div>
          {o.userEmail
            ? <label className="btn ghost sm" style={{ cursor: 'pointer' }}>{busy === o.id ? 'Загрузка…' : '＋ Загрузить файл клиенту'}
                <input type="file" className="hidden" disabled={busy === o.id} onChange={(e) => { upload(o, e.target.files[0]); e.target.value = ''; }} /></label>
            : <small className="note">У заказа нет аккаунта на сайте: отправьте файл в Telegram или на контакт клиента.</small>}

          <div className="oact" style={{ marginTop: 10 }}>
            <small className="note">Правок: использовано {o.edits.length} из {o.editsTotal}</small>
            <button type="button" className="chip" onClick={() => addEdits(o)}>＋ ещё одна</button>
          </div>
          {o.edits.map((e) => (
            <div className="oedit li" key={e.id}>
              <span>✏️ {e.message}<br /><small>{e.createdAt}</small></span>
              {e.status === 'open' ? <button type="button" className="btn sm" onClick={() => doneEdit(e.id)}>Выполнено</button> : <span className="badge">выполнено</span>}
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}