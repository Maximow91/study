import { Hono } from "hono";
import { serve } from "@hono/node-server";
import { TGK_TOKEN, TGK_WEBHOOK_SECRET } from "../token.mjs";

const PORT = 3002;

// Заглушка: настоящий публичный HTTPS-адрес сервера подставим позже
const WEBHOOK_URL = "https://jenny-attempts-bay-dont.trycloudflare.com/telegram/webhook";

const app = new Hono();

app.get("/echo", (c) => {
  const value = c.req.query("value");

  if (value === undefined) {
    return c.json({ error: "Query parameter 'value' is required" }, 400);
  }

  return c.json({ value });
});

app.get("/courses", (c) => {
  const courses = [
    "Node.js",
    "TypeScript",
    "PostgreSQL",
    "Docker",
    "React",
    "Git",
    "Redis",
    "GraphQL",
    "Kubernetes",
    "Linux",
  ];

  return c.json(courses);
});

app.get("/schedule", (c) => {
  const schedule = [
    { date: "2026-12-01", course: "Node.js", topic: "Модуль http" },
    { date: "2026-12-03", course: "Node.js", topic: "Работа с файлами" },
    { date: "2026-12-05", course: "TypeScript", topic: "Базовые типы" },
    { date: "2026-12-08", course: "PostgreSQL", topic: "SELECT и WHERE" },
    { date: "2026-12-10", course: "Docker", topic: "Образы и контейнеры" },
    { date: "2026-12-12", course: "React", topic: "Компоненты" },
  ];

  const date = c.req.query("date");
  const from = c.req.query("from");
  const to = c.req.query("to");

  const isValidDate = (s) =>
    /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(s));

  for (const [name, param] of Object.entries({ date, from, to })) {
    if (param !== undefined && !isValidDate(param)) {
      return c.json({ error: `Query parameter '${name}' must be in YYYY-MM-DD format` }, 400);
    }
  }

  // Даты в формате YYYY-MM-DD можно сравнивать как строки
  const result = schedule.filter(
    (lesson) =>
      (date === undefined || lesson.date === date) &&
      (from === undefined || lesson.date >= from) &&
      (to === undefined || lesson.date <= to),
  );

  return c.json(result);
});

app.post("/telegram/webhook", async (c) => {
  // Telegram присылает секрет из setWebhook в этом заголовке.
  // Без него запрос пришёл не от Telegram: отклоняем, тело не читаем.
  if (c.req.header("X-Telegram-Bot-Api-Secret-Token") !== TGK_WEBHOOK_SECRET) {
    console.warn("webhook: rejected request with wrong secret token");
    return c.json({ error: "Forbidden" }, 403);
  }

  const body = await c.req.json();
  console.log("webhook body:", JSON.stringify(body, null, 2));
  return c.json({ ok: true });
})
  
app.notFound((c) => c.json({ error: "Not found" }, 404));

serve({ fetch: app.fetch, port: PORT }, async (info) => {
  console.log(`Server is listening on http://localhost:${info.port}`);

  try {
    const response = await fetch(`https://api.telegram.org/bot${TGK_TOKEN}/setWebhook`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ url: WEBHOOK_URL, secret_token: TGK_WEBHOOK_SECRET }),
    });
    const data = await response.json();

    if (!data.ok) {
      console.error(`setWebhook failed: ${data.error_code} ${data.description}`);
      return;
    }

    console.log(`Webhook is set to ${WEBHOOK_URL}`);
  } catch (error) {
    // Сеть недоступна и т. п.: сервер продолжает работать
    console.error("setWebhook failed:", error.message);
  }
});
