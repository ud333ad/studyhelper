import { Link } from 'react-router-dom';
import { TG_BOT } from '../data/constants.js';
import Icon from './Icon.jsx';

// Реквизиты продавца задаются в .env (VITE_SELLER, VITE_CONTACT_EMAIL): их требуют платёжные сервисы
const SELLER = import.meta.env.VITE_SELLER;
const EMAIL = import.meta.env.VITE_CONTACT_EMAIL;

export default function Footer() {
  return (
    <footer>
      <div className="fg">
        <div>
          <h4 className="flogo"><Icon name="cap" size={20} /> StudyHelp</h4>
          <p>Помощь с учебными материалами: презентации, оформление, консультации и ИИ-инструменты. Быстро, аккуратно, по ГОСТу.</p>
        </div>
        <div><h4>Разделы</h4><Link to="/examples">Примеры</Link><Link to="/pricing">Прайс</Link><Link to="/ai">ИИ-проект</Link><Link to="/profile">Профиль</Link></div>
        <div>
          <h4>Связь</h4>
          <a href={TG_BOT} target="_blank" rel="noreferrer">Telegram-бот</a>
          {EMAIL && <a href={`mailto:${EMAIL}`}>{EMAIL}</a>}
          <Link to="/pricing">Условия</Link>
        </div>
      </div>
      <div className="copy">© {new Date().getFullYear()} StudyHelp{SELLER ? ` · ${SELLER}` : ''}</div>
    </footer>
  );
}
