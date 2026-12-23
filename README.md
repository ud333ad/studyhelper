# StudyHelp

Сайт помощи с учебными работами: React (Vite) + Node.js (Express) + SQLite.

## Структура

```
studyhelp/
├── package.json            # npm workspaces, общие команды
├── .env.example            # образец настроек (скопируйте в .env)
├── client/                 # фронтенд (React + Vite)
│   ├── index.html
│   ├── vite.config.js      # прокси /api -> сервер
│   └── src/
│       ├── main.jsx, App.jsx
│       ├── api.js          # обёртка над fetch
│       ├── context/        # AuthContext, ToastContext
│       ├── hooks/          # useCountUp
│       ├── utils/          # конфетти, хелперы
│       ├── data/constants.js   # тексты, тарифы, формулы калькулятора
│       ├── components/     # Navbar, Footer, SwipeCards, Calculator, OrderForm...
│       ├── pages/          # Home, Examples, Pricing, AiGenerator, AiJob, Profile, Auth
│       └── styles/global.css
└── server/                 # бэкенд (Express)
    └── src/
        ├── index.js        # запуск, защита, раздача собранного клиента
        ├── config.js, db.js
        ├── lib/            # pricing.js (цены и скидки), tokens.js
        ├── middleware/auth.js   # JWT в httpOnly-cookie
        ├── routes/         # auth, orders, ai, yookassaWebhook
        └── services/       # mailer, telegram, ai (нейросеть), yookassa (оплата)
```

## Запуск на компьютере

Нужен Node.js 20+.

```
npm install
cp .env.example .env
npm run dev
```

Откройте http://localhost:5173.

Без настроек всё уже работает в режиме разработки:
- письма не уходят, а ссылка подтверждения почты показывается прямо в форме;
- оплата ИИ-проекта пропускается (демо), текст генерируется заглушкой, пока нет `AI_API_KEY`;
- уведомления Telegram печатаются в консоль сервера.

## Что настроить для боя

1. `JWT_SECRET`: длинная случайная строка.
2. `APP_URL`: адрес сайта (например, https://mysite.com).
3. Почта: `SMTP_*` (подойдёт Brevo, Mailgun, Gmail SMTP с паролем приложения).
4. Telegram: токен от @BotFather и `TG_CHAT_ID` (узнать у @userinfobot).
5. ЮKassa: в личном кабинете возьмите `shopId` и секретный ключ (Интеграция -> Ключи API) и впишите в `YOOKASSA_SHOP_ID` и `YOOKASSA_SECRET_KEY`. Для проверки сначала используйте тестовый магазин ЮKassa. Если в магазине включены чеки 54-ФЗ, поставьте `YOOKASSA_SEND_RECEIPT=true` (значения НДС и предмета расчёта в `server/src/routes/ai.js` подберите под свою систему налогообложения). Уведомления: Интеграция -> HTTP-уведомления, адрес `APP_URL/api/yookassa/webhook`, событие `payment.succeeded` (нужен HTTPS, порт 443 или 8443). Даже без уведомлений сайт сам проверяет платёж, когда клиент возвращается на страницу.
6. Нейросеть: `AI_API_KEY`, при необходимости `AI_BASE_URL` и `AI_MODEL` (любой OpenAI-совместимый API).

## Деплой (один сервис)

```
npm install
npm run build      # собирает client/dist
NODE_ENV=production npm start
```

В продакшене Express сам отдаёт собранный React. Подходят Render, Railway, Fly.io или VPS.
База лежит в `server/data/app.db` (SQLite), поэтому нужен постоянный диск (Volume): на бесплатных тарифах с временным диском данные пропадут при перезапуске.

## Как устроены ключевые вещи

- Пароли хранятся в виде bcrypt-хешей, сессия в httpOnly-cookie, токены писем одноразовые и лежат в базе только в виде хеша.
- Скидка рефералов считается на сервере по числу приглашённых с подтверждённой почтой.
- Платёж в ЮKassa создаётся с ключом идемпотентности (id заказа), статус всегда перепроверяется запросом к API, а не берётся из тела уведомления.
- Цена ИИ-проекта (в рублях) считается на сервере (`server/src/lib/pricing.js`), клиенту не доверяем.
- Результат генерации сохраняется в базе по разделам, поэтому при обновлении страницы повторно не оплачивается и не генерируется. Число обращений к нейросети на одну оплату ограничено.
