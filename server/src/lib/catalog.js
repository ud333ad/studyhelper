// Каталог и формула цены. ДОЛЖЕН совпадать с client/src/data/constants.js (CALC, DEAD, EXTRAS)
export const CALC = {
  kurs: { n: 'Курсовая', ic: '📘', base: 1200, per: 60, unit: 'стр.', min: 25, max: 60, def: 30, floor: 2500 },
  ip: { n: 'ИП (индивид. проект)', ic: '🧪', base: 1750, per: 50, unit: 'стр.', min: 15, max: 50, def: 25, floor: 3000 },
  pres: { n: 'Презентация', ic: '📊', base: 250, per: 20, unit: 'слайдов', min: 8, max: 40, def: 15, floor: 400 },
  ref: { n: 'Реферат', ic: '📄', base: 200, per: 25, unit: 'стр.', min: 8, max: 30, def: 15, floor: 500 },
  dok: { n: 'Доклад', ic: '🎤', base: 200, per: 30, unit: 'стр.', min: 3, max: 15, def: 7, floor: 500 },
  kont: { n: 'Контрольная работа', ic: '📝', base: 0, per: 100, unit: 'задач', min: 1, max: 12, def: 3, floor: 300 }
};
export const DEAD = [['7+ дней', 1], ['3–6 дней', 1.2], ['1–2 дня', 1.5], ['24 часа', 2]];
export const EXTRAS = [
  { id: 'plag', label: 'Проверка на антиплагиат', price: 250, types: ['kurs', 'ip', 'ref', 'dok'] },
  { id: 'speech', label: 'Текст для выступления', price: 200, types: ['pres', 'dok', 'kurs', 'ip'] },
  { id: 'slides', label: 'Презентация к работе', price: 450, types: ['kurs', 'ip', 'ref', 'dok'] },
  { id: 'edits', label: 'Дополнительные правки (+2)', price: 200, types: ['kurs', 'ip', 'pres', 'ref', 'dok', 'kont'] }
];

export function calcPrice({ type, volume, deadline = 0, extras = [], discount = 0 }) {
  const c = CALC[type], mult = DEAD[deadline][1];
  const base = Math.max(c.floor, c.base + c.per * volume);
  const ex = EXTRAS.filter((e) => extras.includes(e.id) && e.types.includes(type));
  const total = base * mult + ex.reduce((a, e) => a + e.price, 0);
  return { base, mult, extras: ex, total, final: Math.round((total * (1 - discount / 100)) / 10) * 10 };
}

// Ссылка с сайта: t.me/bot?start=c_<тип>_<объём>_<срок>_<битовая маска допов>
export function parseDeepLink(p = '') {
  const m = /^c_([a-z]+)_(\d{1,3})_(\d)_(\d{1,2})$/.exec(p);
  const c = m && CALC[m[1]], dl = m && Number(m[3]);
  if (!c || dl >= DEAD.length) return null;
  const mask = Number(m[4]);
  return {
    type: m[1], deadline: dl,
    volume: Math.min(c.max, Math.max(c.min, Number(m[2]))),
    extras: EXTRAS.filter((e, i) => mask & (1 << i) && e.types.includes(m[1])).map((e) => e.id)
  };
}
