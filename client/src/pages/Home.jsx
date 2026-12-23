import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import Particles from '../components/Particles.jsx';
import Marquee from '../components/Marquee.jsx';
import CountUp from '../components/CountUp.jsx';
import SwipeCards from '../components/SwipeCards.jsx';
import SectionHead from '../components/SectionHead.jsx';
import Reveal from '../components/Reveal.jsx';
import Icon from '../components/Icon.jsx';
import { api } from '../api.js';
import { STEPS, FAQ, TG_BOT } from '../data/constants.js';

const TRUST = [
  ['shield', 'Оформление по ГОСТ', 'Поля, шрифты, структура и список литературы по требованиям.'],
  ['pen', 'Правки включены', 'Бесплатные правки по условиям выбранного тарифа.'],
  ['card', 'Оплата по этапам', 'Предоплата 30%, остальное после согласования.'],
  ['send', 'Связь в Telegram', 'Статусы заказа и файлы приходят прямо в бота.']
];
const WORDS = ['без стресса', 'по ГОСТу', 'с гарантией', 'аккуратно'];

function Hero({ rv }) {
  const ref = useRef(null);
  const [w, setW] = useState(0);
  useEffect(() => { const t = setInterval(() => setW((i) => (i + 1) % WORDS.length), 2600); return () => clearInterval(t); }, []);

  const parallax = (ev) => {
    const el = ref.current, b = el.getBoundingClientRect();
    const x = (ev.clientX - b.left) / b.width - 0.5, y = (ev.clientY - b.top) / b.height - 0.5;
    el.querySelectorAll('.blob').forEach((o) => { o.style.translate = `${x * -60}px ${y * -40}px`; });
    el.querySelectorAll('.fl').forEach((f, i) => { f.style.translate = `${x * (24 + i * 10)}px ${y * (18 + i * 8)}px`; });
  };

  return (
    <section className="hero" ref={ref} onMouseMove={parallax}>
      <Particles />
      <div className="blob" style={{ width: 300, height: 300, top: -80, right: -60 }} />
      <div className="in">
        <div>
          <span className="pill"><Icon name="spark" size={15} /> Помощь студентам · быстро и по ГОСТу</span>
          <h1>Учебные работы <span key={w} className="in2">{WORDS[w]}</span> и в срок</h1>
          <p className="lead">Привет! Помогу с курсовыми, рефератами, презентациями и другими работами: от темы до оформления.</p>
          <div className="cta">
            <Link className="btn" to="/pricing">Узнать цену →</Link>
            <Link className="btn ghost" to="/examples">Смотреть примеры</Link>
          </div>
          <div className="stats">
            {rv.count > 0
              ? <div><CountUp to={rv.avg} decimals={1} suffix=" ★" /><span>средняя оценка ({rv.count} отз.)</span></div>
              : <div><b>ГОСТ</b><span>оформление по стандартам</span></div>}
            <div><CountUp to={24} suffix=" ч" /><span>самый быстрый срок</span></div>
            <div><b>1–2</b><span>бесплатные правки</span></div>
          </div>
        </div>
        <Link className="visual" to="/examples" title="Смотреть примеры">
          <div className="vmain"><div className="sheet s1" /><div className="sheet s2"><i className="t" /><i /><i className="w" /><i className="m" /><i /><i className="w" /><span className="bd"><Icon name="check" size={13} /> ГОСТ</span></div></div>
          <div className="fl a"><Icon name="book" size={17} /> Структура и план</div>
          <div className="fl b"><Icon name="shield" size={17} /> Оформление по ГОСТ</div>
          <div className="fl c">{rv.count > 0 ? <><Icon name="star" size={17} /> {rv.avg} по отзывам</> : <><Icon name="chat" size={17} /> Ответ в тот же день</>}</div>
        </Link>
      </div>
    </section>
  );
}

export default function Home() {
  const [rv, setRv] = useState({ reviews: [], count: 0, avg: null });
  useEffect(() => { api('/api/reviews').then(setRv).catch(() => {}); }, []);
  return (
    <>
      <Hero rv={rv} />
      <Marquee />
      <section className="s">
        <SectionHead eyebrow="Услуги" title="Что я делаю" sub="Листай карточки: потяни в сторону, чтобы выкинуть" />
        <Reveal className="stackwrap"><SwipeCards /></Reveal>
      </section>

      <div className="band">
        <section className="s">
          <SectionHead eyebrow="Процесс" title="Как это работает" sub="Четыре простых шага от заявки до сдачи" />
          <div className="steps4">
            {STEPS.map(([t, d], i) => (
              <Reveal key={t} tilt className={`step ${i % 2 ? 'zr' : 'zl'}`} delay={i * 90}>
                <div className="n">{i + 1}</div><h3>{t}</h3><p>{d}</p>
              </Reveal>
            ))}
          </div>
        </section>
      </div>

      <section className="s">
        <SectionHead eyebrow="Гарантии" title="Почему это удобно" />
        <div className="trust">
          {TRUST.map(([ic, t, d], i) => (
            <Reveal key={t} tilt className="tr" delay={i * 80}>
              <div className="ti"><Icon name={ic} size={22} /></div><h3>{t}</h3><p>{d}</p>
            </Reveal>
          ))}
        </div>
      </section>

      <section className="s">
        <SectionHead eyebrow="Отзывы" title="Что говорят клиенты" />
        {rv.reviews.length > 0 ? (
          <Reveal className="reviews">
            {rv.reviews.map((r) => (
              <div className="review" key={r.id}>
                <div className="stars">{'★'.repeat(r.stars)}<i>{'★'.repeat(5 - r.stars)}</i></div>
                {r.text && <>«{r.text}»</>}
                <div className="who"><u>{r.name[0]}</u><div><b>{r.name}</b><small>{r.spec}</small></div></div>
              </div>
            ))}
          </Reveal>
        ) : (
          <Reveal className="panel center">
            <h3>Первые отзывы скоро появятся</h3>
            <p className="note" style={{ margin: '8px 0 18px' }}>Отзыв можно оставить в Telegram-боте после выполнения заказа. Все отзывы настоящие.</p>
            <a className="btn" href={TG_BOT} target="_blank" rel="noreferrer"><Icon name="send" size={17} /> Заказать в Telegram</a>
          </Reveal>
        )}
      </section>

      <section className="s" style={{ paddingTop: 0 }}>
        <SectionHead eyebrow="FAQ" title="Частые вопросы" />
        <Reveal className="faq">
          {FAQ.map(([q, a]) => <details key={q}><summary>{q}</summary><p>{a}</p></details>)}
        </Reveal>
      </section>

      <Reveal className="banner">
        <h2>Готовы начать?</h2>
        <p>Расскажите о задании — я назову цену и сроки в тот же день.</p>
        <Link className="btn" to="/pricing">Оформить заказ →</Link>
      </Reveal>
    </>
  );
}
