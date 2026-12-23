import { Link, useLocation } from 'react-router-dom';
import { TG_BOT } from '../data/constants.js';
import Icon from './Icon.jsx';

// Закреплённая панель действий внизу экрана на телефоне
export default function MobileBar() {
  const { pathname } = useLocation();
  if (/^\/(auth|verify|reset)/.test(pathname)) return null;
  return (
    <div className="mbar">
      {pathname !== '/pricing' && <Link className="btn" to="/pricing"><Icon name="calc" size={18} /> Рассчитать цену</Link>}
      <a className="btn ghost" href={TG_BOT} target="_blank" rel="noreferrer"><Icon name="send" size={18} /> Telegram</a>
    </div>
  );
}
