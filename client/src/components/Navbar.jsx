import { useEffect, useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { useTheme } from '../hooks/useTheme.js';
import Icon from './Icon.jsx';

export default function Navbar() {
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const { user, logout } = useAuth();
  const [theme, toggleTheme] = useTheme();
  const navigate = useNavigate();
  const cls = ({ isActive }) => (isActive ? 'on' : '');

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 40);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  return (
    <nav className={scrolled ? 'sc' : ''}>
      <Link className="logo" to="/"><i><Icon name="cap" size={22} color="#fff" /></i>StudyHelp</Link>
      <div className={`links ${open ? 'open' : ''}`} onClick={() => setOpen(false)}>
        <NavLink to="/" end className={cls}>Главная</NavLink>
        <NavLink to="/examples" className={cls}>Примеры</NavLink>
        <NavLink to="/pricing" className={cls}>Прайс</NavLink>
        <NavLink to="/ai" className={cls}><Icon name="spark" size={15} style={{ marginRight: 5, verticalAlign: -2 }} />ИИ-проект</NavLink>
        <NavLink to="/profile" className={cls}>Профиль</NavLink>
        {user
          ? <a href="#logout" onClick={async (e) => { e.preventDefault(); await logout(); navigate('/auth'); }}>Выход</a>
          : <NavLink to="/auth" className={cls}>Вход</NavLink>}
      </div>
      <button className="theme" type="button" aria-label="Сменить тему" title={theme === 'dark' ? 'Светлая тема' : 'Тёмная тема'} onClick={toggleTheme}><Icon name={theme === 'dark' ? 'sun' : 'moon'} size={18} /></button>
      <button className="burger" aria-label="Меню" aria-expanded={open} onClick={() => setOpen((o) => !o)}><Icon name={open ? 'x' : 'menu'} size={22} /></button>
    </nav>
  );
}
