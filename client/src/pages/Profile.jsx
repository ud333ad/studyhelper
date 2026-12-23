import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api.js';
import { REF_STEPS, tgStart } from '../data/constants.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { rub } from '../utils/helpers.js';
import Reveal from '../components/Reveal.jsx';
import Icon from '../components/Icon.jsx';

const STATUS_RU = { new: 'Новый', accepted: 'Принят', in_progress: 'В работе', done: 'Готово' };

function resize(file, size = 256) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const s = Math.min(img.width, img.height), cv = document.createElement('canvas');
      cv.width = cv.height = size;
      cv.getContext('2d').drawImage(img, (img.width - s) / 2, (img.height - s) / 2, s, s, 0, 0, size, size);
      resolve(cv.toDataURL('image/jpeg', 0.85));
    };
    img.onerror = reject;
    img.src = URL.createObjectURL(file);
  });
}

const kb = (n) => (n >= 1048576 ? `${(n / 1048576).toFixed(1)} МБ` : `${Math.max(1, Math.round(n / 1024))} КБ`);

function OrderCard({ o, extra, onChanged }) {
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const files = extra?.files || [];
  const edits = extra?.edits || [];
  const left = extra?.editsLeft ?? 0;

  const send = async () => {
    if (text.trim().length < 5) return toast('Опишите, что нужно исправить');
    setBusy(true);
    try {
      await api(`/api/my/orders/${o.id}/edits`, { method: 'POST', body: { message: text.trim() } });
      setText(''); setOpen(false); toast('Правка отправлена');
      onChanged();
    } catch (err) { toast(err.message || 'Не удалось отправить'); }
    setBusy(false);
  };

  return (
    <div className="li" style={{ display: 'block' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, alignItems: 'center' }}>
        <span><b>#{o.id} {o.type}</b>{o.source === 'telegram' && ' ✈️'}<br /><small>{o.created_at}{o.estimate ? ` · ~${o.estimate} ₽` : ''}</small></span>
        <span className="badge">{STATUS_RU[o.status] || o.status}</span>
      </div>

      {files.length > 0 && (
        <div style={{ marginTop: 12 }}>
          <small style={{ color: 'var(--gray)' }}>Готовые файлы</small>
          {files.map((f) => (
            <div key={f.id} style={{ display: 'flex', justifyContent: 'space-between', gap: 10, alignItems: 'center', marginTop: 6 }}>
              <span style={{ wordBreak: 'break-all' }}>{f.name} <small style={{ color: 'var(--gray)' }}>· {kb(f.size)}</small></span>
              <a className="btn sm" href={`/api/my/files/${f.id}`} download>Скачать</a>
            </div>
          ))}
        </div>
      )}

      {edits.length > 0 && (
        <div style={{ marginTop: 12 }}>
          <small style={{ color: 'var(--gray)' }}>Ваши правки</small>
          {edits.map((e) => (
            <div key={e.id} style={{ display: 'flex', justifyContent: 'space-between', gap: 10, marginTop: 6 }}>
              <span style={{ wordBreak: 'break-word' }}>{e.message}</span>
              <span className={`badge ${e.status === 'done' ? 'ok' : ''}`}>{e.status === 'done' ? 'Выполнена' : 'В работе'}</span>
            </div>
          ))}
        </div>
      )}

      {files.length > 0 && (
        <div style={{ marginTop: 12 }}>
          {left > 0 ? (
            open ? (
              <>
                <textarea value={text} onChange={(e) => setText(e.target.value)} rows={3} maxLength={2000} placeholder="Что нужно исправить или добавить?" style={{ width: '100%' }} />
                <div style={{ display: 'flex', gap: 8, marginTop: 8 }}>
                  <button className="btn sm" disabled={busy} onClick={send}>Отправить</button>
                  <button className="btn sm ghost" onClick={() => setOpen(false)}>Отмена</button>
                </div>
              </>
            ) : (
              <button className="btn sm ghost" onClick={() => setOpen(true)}>Запросить правку (осталось бесплатных: {left})</button>
            )
          ) : (
            <small style={{ color: 'var(--gray)' }}>Бесплатные правки закончились</small>
          )}
        </div>
      )}
    </div>
  );
}

export default function Profile() {
  const { user, setUser, loading, logout } = useAuth();
  const toast = useToast();
  const [orders, setOrders] = useState([]);
  const [extras, setExtras] = useState({});
  const [jobs, setJobs] = useState([]);
  const [width, setWidth] = useState(0);

  const loadOrders = () => {
    api('/api/orders/mine').then((r) => setOrders(r.orders)).catch(() => {});
    api('/api/my/orders').then((r) => setExtras(Object.fromEntries(r.orders.map((x) => [x.id, x])))).catch(() => {});
  };

  useEffect(() => {
    if (!user) return;
    loadOrders();
    api('/api/ai/jobs').then((r) => setJobs(r.jobs)).catch(() => {});
    const onFocus = () => api('/api/auth/me').then((r) => setUser(r.user)).catch(() => {});
    window.addEventListener('focus', onFocus);
    const max = REF_STEPS[REF_STEPS.length - 1][0];
    const t = setTimeout(() => setWidth(Math.min(100, (user.refs / max) * 100)), 150);
    return () => { clearTimeout(t); window.removeEventListener('focus', onFocus); };
  }, [user]);

  if (loading) return null;
  if (!user) return (
    <div className="wrap"><div className="panel center"><h3>Войдите, чтобы открыть профиль</h3><br /><Link className="btn" to="/auth">Войти / Регистрация</Link></div></div>
  );

  const link = `${window.location.origin}/auth?ref=${user.refCode}`;
  const upload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    try {
      const avatar = await resize(file);
      const r = await api('/api/auth/me/avatar', { method: 'PUT', body: { avatar } });
      setUser(r.user);
    } catch (err) { toast(err.message || 'Не удалось загрузить фото'); }
  };

  const linkTg = async () => {
    try {
      const r = await api('/api/auth/me/telegram-link', { method: 'POST' });
      window.open(tgStart(`l_${r.code}`), '_blank');
      toast('Откройте бота и нажмите Start');
    } catch (err) { toast(err.message || 'Не удалось получить ссылку'); }
  };
  const unlinkTg = async () => {
    try { const r = await api('/api/auth/me/telegram', { method: 'DELETE' }); setUser(r.user); } catch (err) { toast(err.message || 'Ошибка'); }
  };

  return (
    <div className="wrap">
      <div className="panel" style={{ overflow: 'hidden' }}>
        <div className="cover-p" />
        <div className="row">
          <label>
            <div className="avatar">{user.avatar ? <img src={user.avatar} alt="" className="avatar" style={{ margin: 0, border: 0 }} /> : <Icon name="user" size={52} />}</div>
            <input type="file" accept="image/*" className="hidden" onChange={upload} />
          </label>
          <div style={{ flex: 1, paddingBottom: 6 }}>
            <h2 style={{ fontSize: '1.8rem' }}>{user.first} {user.last}</h2>
            <p style={{ color: 'var(--gray)' }}>{user.email} <span className={`badge ${user.verified ? 'ok' : ''}`}>{user.verified ? 'почта подтверждена' : 'не подтверждена'}</span></p>
          </div>
          <button className="btn ghost sm" onClick={logout}>Выйти</button>
        </div>
      </div>

      <Reveal className="panel">
        <span className="eyebrow">Рефералы</span>
        <h3>Пригласи друга — получи скидку</h3>
        <p style={{ color: 'var(--gray)', marginBottom: 12 }}>Скидка растёт, когда друзья переходят по ссылке и подтверждают почту:</p>
        <input readOnly value={link} onFocus={(e) => e.target.select()} />
        <button className="btn" onClick={() => { navigator.clipboard.writeText(link); toast('Ссылка скопирована'); }}>Копировать ссылку</button>
        <div style={{ marginTop: 26, display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap' }}>
          <span>Приглашено: <b>{user.refs}</b></span><span>Ваша скидка: <b className="o">{user.discount}%</b></span>
        </div>
        <div className="bar"><i style={{ width: `${width}%` }} /></div>
        <div className="rsteps">{REF_STEPS.map(([n, p]) => <span key={n} className={user.refs >= n ? 'done' : ''}>{n} чел.<br />{p}%</span>)}</div>
      </Reveal>

      <Reveal className="panel">
        <span className="eyebrow">Telegram</span>
        <h3>{user.tgLinked ? 'Telegram привязан' : 'Привяжите Telegram'}</h3>
        <p style={{ color: 'var(--gray)', marginBottom: 14 }}>
          {user.tgLinked
            ? 'Заказы из бота и с сайта собраны здесь, а уведомления о статусе приходят в Telegram.'
            : 'Заказы из бота появятся в профиле, скидка будет учитываться в боте, а статусы придут в Telegram.'}
        </p>
        {user.tgLinked ? <button className="btn ghost sm" onClick={unlinkTg}>Отвязать</button> : <button className="btn" onClick={linkTg}><Icon name="send" size={17} /> Привязать Telegram</button>}
      </Reveal>

      <div className="panel">
        <h3>Мои заказы</h3>
        {orders.length === 0 && <p className="note">Пока пусто. <Link className="o" to="/pricing">Оформить заказ</Link></p>}
        {orders.map((o) => <OrderCard key={o.id} o={o} extra={extras[o.id]} onChanged={loadOrders} />)}
      </div>

      <div className="panel">
        <h3>Мои ИИ-проекты</h3>
        {jobs.length === 0 && <p className="note">Пока пусто. <Link className="o" to="/ai">Создать проект</Link></p>}
        {jobs.map((j) => (
          <div className="li" key={j.id}>
            <span><b>{j.typeName}</b>, {j.pages}<br /><small>{j.topic} · {rub(j.amount)}</small></span>
            <Link className="btn sm ghost" to={`/ai/${j.id}`}>{j.status === 'done' ? 'Открыть' : j.status === 'pending' ? 'К оплате' : j.status === 'canceled' ? 'Отменён' : 'Продолжить'}</Link>
          </div>
        ))}
      </div>
    </div>
  );
}