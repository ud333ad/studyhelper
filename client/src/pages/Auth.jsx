import { useEffect, useRef, useState } from 'react';
import { Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { api } from '../api.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { confetti } from '../utils/helpers.js';

export function Book({ flip, cover, children }) {
  return (
    <div className="bookwrap">
      <div className={`book ${flip ? 'flip' : ''}`}>
        <div className="cover"><h3>StudyHelp</h3><p>{cover}</p></div>
        <div className="page">{children}</div>
      </div>
    </div>
  );
}

const DevLink = ({ link }) => link ? <div className="msg">Режим разработки (SMTP не настроен): <a href={link}>откройте ссылку из «письма»</a></div> : null;

function LoginForm({ go }) {
  const { login } = useAuth();
  const nav = useNavigate();
  const toast = useToast();
  const [f, setF] = useState({ email: '', password: '' });
  const [msg, setMsg] = useState('');
  const [resend, setResend] = useState(false);
  const [dev, setDev] = useState('');
  const set = (k) => (e) => setF((s) => ({ ...s, [k]: e.target.value }));

  const submit = async (e) => {
    e.preventDefault(); setMsg(''); setResend(false);
    try { await login(f.email, f.password); toast('Добро пожаловать!'); nav('/profile'); }
    catch (err) { setMsg(err.message); setResend(err.code === 'NOT_VERIFIED'); }
  };
  const again = async () => { const r = await api('/api/auth/resend', { method: 'POST', body: { email: f.email } }); setDev(r.devLink || ''); toast('Письмо отправлено повторно'); };

  return (
    <>
      <h3>Вход</h3>
      <form onSubmit={submit}>
        <input type="email" placeholder="Почта" required value={f.email} onChange={set('email')} />
        <input type="password" placeholder="Пароль" required value={f.password} onChange={set('password')} />
        <button className="btn">Войти</button>
      </form>
      <p style={{ marginTop: 12 }}><a onClick={() => go('forgot')}>Забыл пароль?</a> · <a onClick={() => go('register')}>Регистрация</a></p>
      {msg && <div className="msg">{msg} {resend && <a onClick={again}>Отправить письмо ещё раз</a>}</div>}
      <DevLink link={dev} />
    </>
  );
}

function RegisterForm({ go, refCode }) {
  const [f, setF] = useState({ first: '', last: '', email: '', password: '', password2: '' });
  const [msg, setMsg] = useState('');
  const [done, setDone] = useState(null);
  const set = (k) => (e) => setF((s) => ({ ...s, [k]: e.target.value }));

  const submit = async (e) => {
    e.preventDefault(); setMsg('');
    if (f.password !== f.password2) return setMsg('Пароли не совпадают');
    try {
      const r = await api('/api/auth/register', { method: 'POST', body: { first: f.first, last: f.last, email: f.email, password: f.password, ref: refCode || undefined } });
      setDone(r);
    } catch (err) { setMsg(err.message); }
  };

  if (done) return (
    <>
      <h3>Проверьте почту</h3>
      <div className="msg">Мы отправили письмо на <b>{f.email}</b>. Перейдите по ссылке, чтобы подтвердить адрес и войти.</div>
      <DevLink link={done.devLink} />
      <p style={{ marginTop: 12 }}><a onClick={() => go('login')}>К входу</a></p>
    </>
  );
  return (
    <>
      <h3>Регистрация</h3>
      <form onSubmit={submit}>
        <input placeholder="Имя" required value={f.first} onChange={set('first')} />
        <input placeholder="Фамилия" required value={f.last} onChange={set('last')} />
        <input type="email" placeholder="Почта" required value={f.email} onChange={set('email')} />
        <input type="password" placeholder="Пароль (от 6 символов)" minLength={6} required value={f.password} onChange={set('password')} />
        <input type="password" placeholder="Подтверждение пароля" required value={f.password2} onChange={set('password2')} />
        <button className="btn">Создать аккаунт</button>
      </form>
      <p style={{ marginTop: 12 }}><a onClick={() => go('login')}>Уже есть аккаунт</a></p>
      {msg && <div className="msg">{msg}</div>}
    </>
  );
}

function ForgotForm({ go }) {
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(null);
  const submit = async (e) => { e.preventDefault(); setSent(await api('/api/auth/forgot', { method: 'POST', body: { email } })); };
  return (
    <>
      <h3>Сброс пароля</h3>
      <form onSubmit={submit}>
        <input type="email" placeholder="Почта" required value={email} onChange={(e) => setEmail(e.target.value)} />
        <button className="btn">Отправить ссылку</button>
      </form>
      <p style={{ marginTop: 12 }}><a onClick={() => go('login')}>Назад</a></p>
      {sent && <div className="msg">Если такая почта есть в базе, мы отправили ссылку для сброса.</div>}
      {sent && <DevLink link={sent.devLink} />}
    </>
  );
}

export default function Auth() {
  const [sp] = useSearchParams();
  const { user } = useAuth();
  const urlRef = sp.get('ref');
  const [mode, setMode] = useState(urlRef ? 'register' : 'login');
  const [flip, setFlip] = useState(false);

  useEffect(() => { if (urlRef) localStorage.setItem('ref', urlRef); }, [urlRef]);
  if (user) return <Navigate to="/profile" replace />;

  const go = (m) => { setFlip(true); setTimeout(() => { setMode(m); setFlip(false); }, 450); };
  return (
    <Book flip={flip} cover="Откройте книгу, чтобы войти в аккаунт или создать новый. Ваши заказы и скидки всегда под рукой.">
      {mode === 'login' && <LoginForm go={go} />}
      {mode === 'register' && <RegisterForm go={go} refCode={urlRef || localStorage.getItem('ref')} />}
      {mode === 'forgot' && <ForgotForm go={go} />}
    </Book>
  );
}

export function Reset() {
  const [sp] = useSearchParams();
  const nav = useNavigate();
  const toast = useToast();
  const [pw, setPw] = useState('');
  const [msg, setMsg] = useState('');
  const submit = async (e) => {
    e.preventDefault();
    try { await api('/api/auth/reset', { method: 'POST', body: { token: sp.get('token'), password: pw } }); toast('Пароль изменён. Войдите с новым паролем'); nav('/auth'); }
    catch (err) { setMsg(err.message); }
  };
  return (
    <Book cover="Придумайте новый пароль — и снова в путь.">
      <h3>Новый пароль</h3>
      <form onSubmit={submit}>
        <input type="password" minLength={6} required placeholder="Новый пароль (от 6 символов)" value={pw} onChange={(e) => setPw(e.target.value)} />
        <button className="btn">Сохранить</button>
      </form>
      {msg && <div className="msg">{msg}</div>}
    </Book>
  );
}

export function Verify() {
  const [sp] = useSearchParams();
  const { refresh } = useAuth();
  const nav = useNavigate();
  const toast = useToast();
  const ran = useRef(false);
  const [msg, setMsg] = useState('Подтверждаем почту…');

  useEffect(() => {
    if (ran.current) return;
    ran.current = true;
    api('/api/auth/verify', { method: 'POST', body: { token: sp.get('token') } })
      .then(async () => { await refresh(); toast('Почта подтверждена ✔'); confetti(); nav('/profile'); })
      .catch((e) => setMsg(e.message));
  }, []); // eslint-disable-line

  return <div className="wrap"><div className="panel center"><h3>{msg}</h3></div></div>;
}
