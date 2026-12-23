// Цены ИИ-проектов в рублях. Считаются только на сервере: клиенту доверять нельзя.
export const AI_TYPES = {
  ref:  { name: 'Реферат',                      base: 150, per: 15, min: 8,  max: 25, unit: 'page'  },
  dok:  { name: 'Доклад',                       base: 200, per: 20, min: 3,  max: 12, unit: 'page'  },
  pres: { name: 'Презентация (тексты слайдов)', base: 150, per: 12, min: 8,  max: 30, unit: 'slide' },
  kurs: { name: 'Курсовая (основа)',            base: 300, per: 25, min: 20, max: 30, unit: 'page'  },
  ip:   { name: 'Индивидуальный проект',        base: 300, per: 25, min: 15, max: 30, unit: 'page'  }
};

export const aiAmount = (t, pages) => AI_TYPES[t].base + AI_TYPES[t].per * pages;
export const aiItemsCount = (t, pages) => AI_TYPES[t].unit === 'slide' ? pages : Math.ceil(pages * 300 / 380);

export const REF_STEPS = [[5, 5], [10, 10], [25, 15], [50, 25]];
export const discountFor = (n) => REF_STEPS.filter(([need]) => n >= need).map(([, p]) => p).pop() || 0;
