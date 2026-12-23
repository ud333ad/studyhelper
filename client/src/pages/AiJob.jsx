import { useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api } from '../api.js';
import { confetti, esc, sleep } from '../utils/helpers.js';
import { useToast } from '../context/ToastContext.jsx';

const Paras = ({ text }) => <>{(text || '').trim().split(/\n\n+/).map((p, i) => <p key={i} style={{ whiteSpace: 'pre-line' }}>{p}</p>)}</>;

export default function AiJob() {
  const { id } = useParams();
  const toast = useToast();
  const [job, setJob] = useState(null);
  const [err, setErr] = useState('');
  const started = useRef(false);

  useEffect(() => {
    let stop = false;
    (async () => {
      try {
        let j = await api(`/api/ai/jobs/${id}`);
        while (!stop && j.status === 'pending') { setJob(j); await sleep(3000); j = await api(`/api/ai/jobs/${id}`); }
        if (stop || started.current) return;
        if (j.status === 'canceled') { setJob(j); return; }
        started.current = true;
        setJob(j);

        let items = j.items;
        if (!items) {
          items = (await api(`/api/ai/jobs/${id}/outline`, { method: 'POST' })).items;
        }
        const texts = Array.from({ length: items.length }, (_, i) => (j.texts && j.texts[i]) || '');
        setJob((p) => ({ ...p, status: 'paid', items, texts: [...texts] }));

        let next = 0;
        const worker = async () => {
          while (next < items.length) {
            const i = next++;
            if (texts[i]) continue;
            for (let tries = 0; ; tries++) {
              try { texts[i] = (await api(`/api/ai/jobs/${id}/sections/${i}`, { method: 'POST' })).text; break; }
              catch (e) { if (tries >= 2) throw e; await sleep(1500); }
            }
            setJob((p) => ({ ...p, texts: [...texts] }));
          }
        };
        await Promise.all([worker(), worker(), worker()]);
        setJob((p) => ({ ...p, status: 'done', texts: [...texts] }));
        if (!j.texts || !j.texts.every(Boolean)) confetti();
      } catch (e) { setErr(e.message); }
    })();
    return () => { stop = true; };
  }, [id]);

  const items = job?.items || [], texts = job?.texts || [];
  const done = texts.filter(Boolean).length;
  const finished = items.length > 0 && done === items.length;

  const download = () => {
    const body = items.map((it, i) => `<h2>${esc(it)}</h2>${(texts[i] || '').split(/\n\n+/).map((p) => `<p>${esc(p).replace(/\n/g, '<br>')}</p>`).join('')}`).join('');
    const doc = `<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word"><head><meta charset="utf-8"><title>${esc(job.topic)}</title></head><body style="font-family:'Times New Roman';font-size:14pt;line-height:1.5"><h1 style="text-align:center">${esc(job.topic)}</h1>${body}</body></html>`;
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob(['\ufeff', doc], { type: 'application/msword' }));
    a.download = 'work.doc';
    a.click();
  };
  const copy = () => { navigator.clipboard.writeText(items.map((it, i) => `${it}\n${texts[i]}`).join('\n\n')); toast('Текст скопирован'); };

  return (
    <div className="wrap">
      <div className="panel">
        <Link to="/ai" className="o">← Новый проект</Link>
        <h3 style={{ marginTop: 10 }}>{job?.topic || 'Загрузка…'}</h3>
        {job && <p className="note">{job.typeName}, {job.pages}</p>}
        {err && <div className="msg">Ошибка: {err}. Оплата сохранена — обновите страницу, чтобы продолжить.</div>}
        {job?.status === 'canceled' && <div className="msg">Платёж отменён или не прошёл. <Link className="o" to="/ai">Создать проект заново</Link></div>}
        {job?.status === 'pending' && <div className="msg">Ждём подтверждение оплаты… Страница обновится сама.</div>}
        {items.length > 0 && (
          <>
            <div className="aibar"><i style={{ width: `${(done / items.length) * 100}%` }} /></div>
            <div className="note">{finished ? 'Готово ✔' : `Готово ${done} из ${items.length}`}</div>
            <div className="out">
              {items.map((it, i) => (
                <section key={i}><h4>{it}</h4>{texts[i] ? <Paras text={texts[i]} /> : <div className="sk-l" />}</section>
              ))}
            </div>
            {finished && (
              <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginTop: 16 }}>
                <button className="btn" onClick={download}>⬇ Скачать в Word</button>
                <button className="btn ghost" onClick={copy}>Копировать текст</button>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
