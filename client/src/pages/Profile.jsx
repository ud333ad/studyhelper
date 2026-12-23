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

export default function Profile() {
  const { user, setUser, loading, logout } = useAuth();
  const toast = useToast();
  const [orders, setOrders] = useState([]);
  const [jobs, setJobs] = useState([]);
  const [width, setWidth] = useState(0);

  useEffect(() => {
    if (!user) return;
    api('/api/orders/mine').then((r) => setOrders(r.orders)).catch(() => {});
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
        {orders.map((o) => (
          <div className="li" key={o.id}><span><b>#{o.id} {o.type}</b>{o.source === 'telegram' && ' ✈️'}<br /><small>{o.created_at}{o.estimate ? ` · ~${o.estimate} ₽` : ''}</small></span><span className="badge">{STATUS_RU[o.status] || o.status}</span></div>
        ))}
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
