import { config } from '../config.js';
import { AI_TYPES, aiItemsCount } from '../lib/pricing.js';

const SYSTEM = 'Ты академический помощник. Пиши по-русски, связно и по делу, без воды и без вступлений вроде "Конечно". ' +
  'Не выдумывай конкретные источники, цитаты, статистику и ссылки: если нужны данные, формулируй общо или ставь пометку [уточнить данные].';

const useMock = !config.ai.key && !config.isProd;

async function chat(messages, maxTokens) {
  const r = await fetch(`${config.ai.base}/chat/completions`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${config.ai.key}` },
    body: JSON.stringify({ model: config.ai.model, messages, max_tokens: maxTokens, temperature: 0.7 }),
    signal: AbortSignal.timeout(90_000)
  });
  if (!r.ok) throw new Error(`AI ${r.status}`);
  return (await r.json()).choices[0].message.content;
}

const context = (j) => `Тема: «${j.topic}». Специальность: ${j.specialty || 'не указана'}. Пожелания: ${j.notes || 'нет'}.`;

export async function makeOutline(job) {
  const t = AI_TYPES[job.type], n = aiItemsCount(job.type, job.pages);
  if (useMock) return Array.from({ length: n }, (_, i) => i === 0 ? 'Введение' : i === n - 1 ? 'Заключение' : `Раздел ${i}`);
  const what = t.unit === 'slide'
    ? `Составь список из ровно ${n} слайдов презентации (титульный, содержание, основные, выводы). Формат: "Слайд 1: заголовок".`
    : `Составь подробный план работы типа «${t.name}» объёмом около ${job.pages} страниц: ровно ${n} пунктов (введение, главы и подразделы с нумерацией, заключение; последний пункт «Рекомендации по поиску источников»).`;
  const raw = await chat([{ role: 'system', content: SYSTEM }, { role: 'user', content: `${context(job)} ${what} Верни ТОЛЬКО JSON вида {"items":["...","..."]}.` }], 1500);
  let items;
  try { items = JSON.parse(raw.slice(raw.indexOf('{'), raw.lastIndexOf('}') + 1)).items; } catch { items = null; }
  if (!Array.isArray(items) || !items.length) items = Array.from({ length: n }, (_, i) => i === 0 ? 'Введение' : i === n - 1 ? 'Заключение' : `Раздел ${i}`);
  return items.slice(0, 40).map((x) => String(x).slice(0, 160));
}

export async function makeSection(job, items, i) {
  const t = AI_TYPES[job.type];
  if (useMock) return `Демо-текст пункта «${items[i]}» по теме «${job.topic}». Подключите AI_API_KEY в .env, и здесь появится полноценный текст (около 380 слов), написанный нейросетью.`;
  const plan = items.map((x, k) => `${k + 1}. ${x}`).join('\n');
  const task = t.unit === 'slide'
    ? `Напиши содержимое пункта «${items[i]}»: 3–5 коротких тезисов через дефис и 1–2 предложения заметок для докладчика (до 90 слов).`
    : `Напиши текст пункта «${items[i]}» объёмом около 380 слов. Только текст раздела, без заголовка и без повторов других пунктов. Если это введение: актуальность, цель и задачи; если заключение: выводы.`;
  return chat([{ role: 'system', content: SYSTEM }, { role: 'user', content: `${context(job)}\nПлан работы:\n${plan}\n\n${task}` }], t.unit === 'slide' ? 450 : 1400);
}
