# 07-hono-simple-backend: архитектура бота

Эти правила относятся только к папке `07-hono-simple-backend`. Здесь Telegram-бот на Node.js и Hono: апдейты приходят через вебхук на HTTP-сервер. Каждое изменение и каждая новая функция в этой папке следуют правилам ниже.

## Архитектура: урезанная чистая архитектура из трёх слоёв

```
07-hono-simple-backend/
├── index.mjs                         точка входа: только запуск presentation (httpServer.start())
├── presentation/<имя>-server.mjs     как бот запускается и что показывает
├── application/<имя>-use-case.mjs    что бот делает
└── adapters/<имя>-client.mjs         как бот общается с внешним миром
```

Сейчас в слоях:

- `presentation/http-server.mjs` — `httpServer`: собирает Hono app из роутеров, слушает порт, после старта регистрирует вебхук.
- `presentation/telegram-webhook-server.mjs` — `telegramWebhookServer`: роутер `POST /webhook` (снаружи `/telegram/webhook`) и регистрация вебхука.
- `presentation/telegram-polling-server.mjs` — `telegramPollingServer`: запуск через polling, перенесён из 03. В `index.mjs` не запускается: при включённом вебхуке `getUpdates` не работает.
- `application/echo-message-use-case.mjs` — `echoMessageUseCase`: отвечает «Кря-кря!» с цитатой через 5 секунд.
- `application/connect-webhook-use-case.mjs` — `connectWebhookUseCase`: подключает вебхук.
- `adapters/telegram-api-client.mjs` — `telegramApiClient`: Telegram Bot API.

### Направление зависимостей

**Только сверху вниз: presentation → application → adapters.**

- Слой импортирует только слой ровно под собой. Presentation не обращается к adapters напрямую.
- Нижний слой ничего не знает о верхних и ничего из них не импортирует.
- Импорты внутри одного слоя разрешены. Например, главный HTTP-сервер в `presentation/` подключает роутеры из соседних файлов `presentation/`. Правило выше запрещает только прыжки через слой и импорты снизу вверх.
- **Без dependency inversion.** Никаких интерфейсов, портов, передачи зависимостей параметрами или фабрик. Верхний слой импортирует нижний объект по имени и вызывает его напрямую.

### Объекты, а не классы

- **Классы не используем.** Каждый модуль слоя — объектный литерал, экспортируемый как `export const`. `new Hono()` — объект библиотеки, это не нарушение.
- Состояние (например, `offset`, `port`) хранится полем объекта.
- Внутри методов обращаемся к объекту по имени (`telegramApiClient.offset`), **не через `this`**. Тогда метод можно передать как колбэк, например `router.post("/webhook", telegramWebhookServer.handleUpdate)`.
- Модуль при импорте ничего не запускает. Hono app и роутеры создаются в методах (`createApp()`, `routes()`), а не на верхнем уровне модуля. Запуск — только в `index.mjs`.

### Ответственность слоёв (separation of concerns)

**Adapters** — единственное место, которое знает о внешней системе (Telegram Bot API):
- адрес API и токен, имена методов, `offset`, формат апдейтов, `entities`, `secret_token`, проверка `data.ok`;
- переводит внешний формат в простые объекты (`{ chatId, text }`) и обратно: `parseUpdate(update)`;
- сырые поля Telegram (`chat_id`, `update_id`, `message.chat.id`) **не читаются** за пределами адаптера. Апдейт из вебхука presentation и application передают дальше как непрозрачное значение.

**Application** — логика бота (сценарий):
- решает, что ответить: текст, содержание ответа;
- не знает про HTTP, Hono, `fetch`, формат Telegram и расписание;
- чистые функции (`buildReply`) отделены от оркестрации (`replyToNewMessages`, `replyToUpdate`).

**Presentation** — запуск и вывод:
- HTTP-сервер, маршруты, проверка заголовков запроса, расписание (polling), вывод в консоль;
- перехватывает ошибки, чтобы один сбой не ронял процесс;
- вызывает только use case.

### Именование

| Слой | Объект (camelCase) | Файл (kebab-case) |
|---|---|---|
| Presentation | `telegramWebhookServer` | `telegram-webhook-server.mjs` |
| Application | `echoMessageUseCase` | `echo-message-use-case.mjs` |
| Adapters | `telegramApiClient` | `telegram-api-client.mjs` |

Суффиксы ролей: `...Server` в presentation, `...UseCase` в application, `...Client` в adapters. Один объект — один файл. Имена папок слоёв: `presentation`, `application`, `adapters`.

### Куда класть новое

- Новый сценарий поведения бота → новый `...UseCase` в `application/`.
- Новый внешний сервис (другой API, файл, база) → новый `...Client` в `adapters/`.
- Новый способ запуска или вывода (CLI, ещё один набор HTTP-маршрутов) → новый `...Server` в `presentation/`.
- Новые HTTP-маршруты → отдельный `...Server` с методом `routes()`, который возвращает роутер Hono. Подключается в `httpServer.createApp()` через `app.route(префикс, роутер)`.
- Если деталь специфична для Telegram (например, цитата через `blockquote`), она живёт в адаптере. Use case передаёт смысл (`intro`, `quote`), а адаптер собирает формат Telegram.

## Работа с Telegram Bot API

- Запросы: `POST` с JSON-телом (`Content-Type: application/json`) через общий метод `call(method, params)` адаптера.
- Каждый ответ проверяем на `data.ok`. Если он `false`, выбрасываем `Error` с `error_code` и `description`.
- Форматирование ответа — через `entities`, **не `parse_mode`**: тогда пользовательский текст с `<`, `*`, `_` не нужно экранировать.
- Апдейты при polling получаем с `offset = последний update_id + 1`, чтобы не обрабатывать их повторно.

## Вебхук

- При старте сервер вызывает `setWebhook` с адресом `telegramWebhookServer.url` и `secret_token`.
- `handleUpdate` первым делом сверяет заголовок `X-Telegram-Bot-Api-Secret-Token` с секретом. Не совпал — `403`, тело не читаем.
- На апдейт сразу отвечаем `200`, а ответ в чат отправляем в фоне с `.catch`. Иначе Telegram ждёт задержку ответа, а при ошибке присылает тот же апдейт повторно.
- Сервер слушает порт `3002`. Публичный HTTPS-адрес даёт `npm run tunnel` (Cloudflare quick tunnel). Адрес меняется при каждом запуске туннеля: его нужно обновить в `telegramWebhookServer.url`.

## Код

- ES-модули `.mjs`, Node.js 20+ (этого требует `@hono/node-server`; встроенный `fetch`, top-level `await`).
- Зависимости: только `hono` и `@hono/node-server`. Новые npm-пакеты — только по договорённости.
- Комментарии на русском: коротко, что делает слой или объект и чего он не знает.

## Секреты

- Токен бота и секрет вебхука лежат в `token.mjs` в корне репозитория, на уровень выше этой папки (`export const TGK_TOKEN = "..."`, `export const TGK_WEBHOOK_SECRET = "..."`).
- `TGK_TOKEN` импортируется только в адаптере: `import { TGK_TOKEN } from "../../token.mjs"`.
- `TGK_WEBHOOK_SECRET` импортируется только в `telegramWebhookServer`: он проверяет заголовок и передаёт секрет в `connectWebhookUseCase`.
- `token.mjs` в `.gitignore`. **Никогда не коммитить** его и не вписывать токен или секрет в код.

## Проверка

- `node --check` для каждого изменённого файла.
- Поведение проверяем на подменённом `fetch` (`node --import <stub>.mjs <запуск>.mjs`), а не на живом боте: настоящий запуск вызывает `setWebhook` и отправляет сообщения в чаты.
- Тестовый запуск — отдельный скрипт, который импортирует `httpServer`, меняет `httpServer.port` (порт 3002 может быть занят живым сервером) и при необходимости `echoMessageUseCase.replyDelayMs`, затем вызывает `httpServer.start()`.
