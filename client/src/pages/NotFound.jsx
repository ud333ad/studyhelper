import { Link } from 'react-router-dom';

export default function NotFound() {
  return <div className="wrap"><div className="panel center"><h2>404</h2><p>Такой страницы нет.</p><br /><Link className="btn" to="/">На главную</Link></div></div>;
}
