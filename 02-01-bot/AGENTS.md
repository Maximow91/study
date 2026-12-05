# 02-01-bot: инструкции для агентов

Эти правила относятся только к папке `02-01-bot` и написаны для любого ИИ-агента (Claude Code, Codex, Cursor и др.). Claude Code подключает этот файл через `CLAUDE.md` (`@AGENTS.md`): правила пишем здесь, а не в `CLAUDE.md`.

Здесь Telegram-бот на Node.js и Hono: апдейты приходят через вебхук на HTTP-сервер. Код взят из урока 07 (`07-hono-simple-backend`), структура и имена повторяют конспект «w01-12 Бот на Hono, три слоя». Дальнейшие доработки описаны в ТЗ в `docs/specs/`. Каждое изменение и каждая новая функция в этой папке следуют правилам ниже.

## Архитектура: урезанная чистая архитектура из трёх слоёв

```
02-01-bot/
├── AGENTS.md                                  правила для агентов (этот файл)
├── CLAUDE.md                                  @AGENTS.md: подключает этот файл в Claude Code
├── package.json, pnpm-lock.yaml
├── docs/
│   ├── specs/                                 ТЗ на доработки
│   └── c4/                                    C4-диаграммы
└── src/
    ├── index.mjs                              точка входа: serve + setWebhook
    ├── presentation/
    │   ├── http-app.mjs                       httpApp: Hono-приложение, подключает роутеры, 404
    │   └── telegram-webhook-router.mjs        telegramWebhookRouter: POST /webhook
    ├── application/
    │   └── echo-message-use-case.mjs          echoMessageUseCase: execute({ chatId, text })
    └── adapters/
        └── telegram-api-client.mjs            telegramApiClient: getUpdates, sendMessage, setWebhook
```

Весь код приложения лежит в `src/`. Пути к слоям ниже даны относительно `src/`.

Presentation — это primary (driving) адаптеры: то, что «пинает» приложение. Раньше пинал таймер polling'а, теперь пинает Hono. При смене фреймворка меняется только presentation, `application/` и `adapters/` остаются прежними.

### Направление зависимостей

**Только сверху вниз: presentation → application → adapters.**

- Слой импортирует только слой ровно под собой. Presentation не обращается к adapters напрямую.
- Нижний слой ничего не знает о верхних и ничего из них не импортирует.
- Импорты внутри одного слоя разрешены: `http-app.mjs` подключает роутеры из соседних файлов `presentation/`. Правило выше запрещает только прыжки через слой и импорты снизу вверх.
- `index.mjs` — не слой, а точка сборки: импортирует `httpApp` из presentation и `telegramApiClient` из adapters, запускает сервер и регистрирует вебхук.
- **Без dependency inversion.** Никаких интерфейсов, портов, передачи зависимостей параметрами или фабрик. Верхний слой импортирует нижний объект по имени и вызывает его напрямую.

### Объекты, а не классы

- **Классы не используем.** Каждый модуль слоя экспортирует один объект как `export const`. В application и adapters это объектный литерал. В presentation это объект Hono (`export const httpApp = new Hono()`, `export const telegramWebhookRouter = new Hono()`), маршруты на нём объявляются в том же файле.
- Состояние и настройки (например, `baseUrl`, `replyDelayMs`) хранятся полями объекта.
- В адаптере методы обращаются к своему объекту через `this` (`this.baseUrl`), как в конспекте. Это работает, потому что их всегда вызывают через объект: `telegramApiClient.sendMessage(...)`.
- Если метод передаётся как колбэк без объекта (`array.map(obj.method)`, `setInterval(obj.method, ...)`), `this` в нём будет `undefined`. В таком методе обращаемся к объекту по имени (`echoMessageUseCase.replyDelayMs`). В use case так и сделано.
- Модуль при импорте может создать объект Hono и объявить маршруты, но не запускает сервер и не ходит в сеть. Запуск — только в `index.mjs`.

### Ответственность слоёв (separation of concerns)

**Adapters** — единственное место, которое знает, как разговаривать с внешней системой (Telegram Bot API):
- адрес API и токен, имена методов, `secret_token`, тело запроса и заголовки;
- методы принимают простые значения и сами собирают формат Telegram (`sendMessage(chatId, text)` → `{ chat_id, text }`);
- `getUpdates(offset)` — для polling, сейчас не используется: при включённом вебхуке Telegram его не обслуживает;
- `setWebhook(webhookUrl)` получает URL параметром и возвращает ответ Telegram целиком (`{ ok, result, description }`): кому интересно, тот сам сделает `await`.

**Application** — логика бота (сценарий):
- решает, что ответить: текст ответа (`🦆 I repeat after you: <текст>`) и задержку `replyDelayMs` (5 секунд);
- получает простые данные `{ chatId, text }`, а не сырой апдейт Telegram;
- не знает про HTTP, Hono, `fetch`, формат Telegram и расписание.

**Presentation** — как к нам стучатся снаружи:
- Hono-приложение, роутеры, маршруты, коды ответов, адреса и порты;
- роутер проверяет секрет и переводит апдейт вебхука в `{ chatId, text }` (маппинг `update` → `{ chatId, text }`), потом вызывает use case;
- вызывает только use case.

### Именование

| Слой | Объект (camelCase) | Файл (kebab-case) |
|---|---|---|
| Presentation, приложение | `httpApp` | `http-app.mjs` |
| Presentation, роутер | `telegramWebhookRouter` | `telegram-webhook-router.mjs` |
| Application | `echoMessageUseCase` | `echo-message-use-case.mjs` |
| Adapters | `telegramApiClient` | `telegram-api-client.mjs` |

Суффиксы ролей: `...Router` для роутеров Hono в presentation, `...UseCase` в application, `...Client` в adapters. Главный метод use case — `execute`. Один объект — один файл. Имена папок слоёв: `presentation`, `application`, `adapters`.

### Куда класть новое

- Новый сценарий поведения бота → новый `...UseCase` в `application/` с методом `execute`.
- Новый внешний сервис (другой API, файл, база) → новый `...Client` в `adapters/`.
- Новые HTTP-маршруты → новый `...Router` в `presentation/` (`new Hono()` с маршрутами), подключается в `http-app.mjs` через `httpApp.route(префикс, роутер)`. Внутри роутера пути добавляются сегментами.
- Новая низкоуровневая деталь общения с Telegram (endpoint, content type, JSON, форматирование) → метод `telegramApiClient`. Use case передаёт смысл, а адаптер собирает формат Telegram.

## Работа с Telegram Bot API

- Каждый метод адаптера сам делает свой `fetch`: `getUpdates` — `GET` с `offset` в query, `sendMessage` и `setWebhook` — `POST` с JSON-телом (`Content-Type: application/json`).
- Ответ Telegram на `data.ok` не проверяем и ошибку не бросаем, как в конспекте. `setWebhook` возвращает ответ целиком: `index.mjs` выводит его, и `ok: false` видно в консоли. Ошибка `sendMessage` сейчас не видна нигде.
- `parse_mode` не используем: текст уходит как есть, поэтому `<`, `*`, `_` от пользователя не нужно экранировать.

## Вебхук

- `index.mjs` после старта сервера вызывает `telegramApiClient.setWebhook(webhookUrl)` и выводит результат. URL вебхука собирается в `index.mjs` из адреса туннеля и пути `/telegram/webhook`.
- Адрес туннеля прописан в коде — это хардкод только для разработки. Адрес Cloudflare Quick Tunnel меняется при каждом запуске `pnpm tunnel`: его нужно вставить в `src/index.mjs` и перезапустить сервер.
- `telegramWebhookRouter` проверяет заголовок `X-Telegram-Bot-Api-Secret-Token`. Не совпал с `WEBHOOK_SECRET` — `401 { message: "Unauthorized" }`.
- Апдейт без `message.text` (стикер, правка сообщения) роутер подтверждает пустым `{}` и не передаёт в use case.
- Неизвестный путь — `404 { message: "Not Found ☕", code: "404" }` из `http-app.mjs`.
- Порядок запуска: сначала `pnpm tunnel` (берём адрес), потом `pnpm start`. Порт — `process.env.PORT`, по умолчанию `3002`.

## Код

- ES-модули `.mjs`, Node.js 20+ (этого требует `@hono/node-server`; встроенный `fetch`, top-level `await`).
- Зависимости: только `hono` и `@hono/node-server`. Новые пакеты — только по договорённости.

## Пакетный менеджер: pnpm

- Только **pnpm**, не npm и не yarn. Версия закреплена в `package.json` (`packageManager`).
- Установка зависимостей: `pnpm install`. Новый пакет: `pnpm add <пакет>`. Запуск скриптов: `pnpm start`, `pnpm tunnel`.
- `pnpm-lock.yaml` коммитим. `package-lock.json` и `yarn.lock` в проекте не держим.
- pnpm 12 ставится глобально через `npm install -g pnpm`: corepack из Node 20 запустить его не может.
- Комментариев в коде не пишем. Что делает слой и чего он не знает, описано в этом файле.

## Секреты

- `TELEGRAM_TOKEN` и `WEBHOOK_SECRET` лежат в `token.mjs` в корне репозитория `01-bot`, на уровень выше `02-01-bot`. Из файлов слоёв путь к нему — `../../../token.mjs`. Там же старые имена `TGK_TOKEN` и `TGK_WEBHOOK_SECRET` для уроков 01–06: новые экспортируются как их синонимы.
- `TELEGRAM_TOKEN` импортируется только в адаптере. `WEBHOOK_SECRET` — в адаптере (отправить в `setWebhook`) и в `telegramWebhookRouter` (проверить заголовок).
- `token.mjs` в `.gitignore`. **Никогда не коммитить** его и не вписывать токен или секрет в код.

## Диаграммы

### C4

- C4-диаграммы лежат в `docs/c4/` в формате PlantUML: context, container, component, deployment. Рядом с исходниками лежат отрендеренные PNG.
- **Весь текст в C4-диаграммах — на английском**: заголовки, названия, описания, подписи стрелок.
- После изменения `.puml` перерисовать картинки: `plantuml -tpng docs/c4/*.puml`.

### Use case диаграммы

- Строятся из ТЗ в `docs/specs/` скиллом `in-arch-use-case-diagrams`: одна sequence-диаграмма на сценарий.
- **Два языка, два одинаковых набора файлов:** `docs/use-cases/ru/<роль>/uc-*.puml` и `docs/use-cases/en/<роль>/uc-*.puml`. Имена файлов и диаграмм (`UC_...`) в обоих наборах одинаковые.
- `ru` — основной вариант: подписи на русском, ответы бота дословно из ТЗ.
- `en` — перевод `ru`: всё на английском, включая ответы бота. Дословные русские тексты ответов — в `ru`.
- Меняется сценарий — правим оба набора в одном изменении.

## Проверка

- `node --check` для каждого изменённого файла.
- Поведение проверяем на подменённом `fetch` (`node --import <stub>.mjs <запуск>.mjs`), а не на живом боте: настоящий запуск вызывает `setWebhook` и отправляет сообщения в чаты.
- Тестовый запуск — на другом порту через `PORT=3199` (порт 3002 может быть занят живым сервером). Подменённый `fetch` подключается к настоящему скрипту так: `PORT=3199 NODE_OPTIONS="--import <stub>.mjs" pnpm start`.
- Чтобы не ждать 5 секунд, отдельный скрипт запуска сначала меняет `echoMessageUseCase.replyDelayMs`, потом импортирует `src/index.mjs`.
