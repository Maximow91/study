import { Hono } from "hono";
import { serve } from "@hono/node-server";
import { telegramWebhookServer } from "./telegram-webhook-server.mjs";

// Главный HTTP-сервер: собирает роутеры presentation в один Hono app и слушает порт.
// Новые роутеры подключаются здесь через app.route(префикс, роутер).

export const httpServer = {
  port: 3002,

  createApp() {
    const app = new Hono();

    // Все маршруты роутера получают префикс /telegram: POST /telegram/webhook
    app.route("/telegram", telegramWebhookServer.routes());

    app.notFound((c) => c.json({ error: "Not found" }, 404));
    return app;
  },

  start() {
    serve({ fetch: httpServer.createApp().fetch, port: httpServer.port }, async (info) => {
      console.log(`Server is listening on http://localhost:${info.port}`);
      await telegramWebhookServer.register();
    });
  },
};
