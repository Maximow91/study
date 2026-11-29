import { Hono } from "hono";
import { TGK_WEBHOOK_SECRET } from "../../token.mjs";
import { connectWebhookUseCase } from "../application/connect-webhook-use-case.mjs";
import { echoMessageUseCase } from "../application/echo-message-use-case.mjs";

// Принимает апдейты от Telegram по HTTP и регистрирует вебхук при старте.
// Свои маршруты отдаёт отдельным роутером Hono, который монтируется в общий app.

export const telegramWebhookServer = {
  // Адрес туннеля меняется при каждом запуске cloudflared
  url: "https://nascar-vacuum-prepared-usa.trycloudflare.com/telegram/webhook",

  async handleUpdate(c) {
    // Telegram присылает секрет из setWebhook в этом заголовке.
    // Без него запрос пришёл не от Telegram: отклоняем, тело не читаем.
    if (c.req.header("X-Telegram-Bot-Api-Secret-Token") !== TGK_WEBHOOK_SECRET) {
      console.warn("webhook: rejected request with wrong secret token");
      return c.json({ error: "Forbidden" }, 403);
    }

    const body = await c.req.json();
    console.log("webhook body:", JSON.stringify(body, null, 2));

    // Отвечаем в фоне: Telegram сразу получает 200 и не ждёт задержку ответа.
    // Ошибку отправки только выводим, иначе Telegram прислал бы апдейт повторно.
    echoMessageUseCase
      .replyToUpdate(body)
      .then((message) => {
        if (message) console.log("replied to:", JSON.stringify(message, null, 2));
      })
      .catch((error) => console.error(`Ошибка: ${error.message}`));

    return c.json({ ok: true });
  },

  routes() {
    const router = new Hono();
    router.post("/webhook", telegramWebhookServer.handleUpdate);
    return router;
  },

  async register() {
    try {
      await connectWebhookUseCase.connect({
        url: telegramWebhookServer.url,
        secretToken: TGK_WEBHOOK_SECRET,
      });
      console.log(`Webhook is set to ${telegramWebhookServer.url}`);
    } catch (error) {
      // Сеть недоступна или Telegram отказал: сервер продолжает работать
      console.error(`setWebhook failed: ${error.message}`);
    }
  },
};
