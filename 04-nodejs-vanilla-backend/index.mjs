import { createServer } from "node:http";

const PORT = 3000;

const server = createServer((req, res) => {
  const url = new URL(req.url, `http://${req.headers.host}`);

  if (req.method === "GET" && url.pathname === "/echo") {
    const value = url.searchParams.get("value");

    if (value === null) {
      res.writeHead(400, { "Content-Type": "application/json; charset=utf-8" });
      res.end(JSON.stringify({ error: "Query parameter 'value' is required" }));
      return;
    }

    res.writeHead(200, { "Content-Type": "application/json; charset=utf-8" });
    res.end(JSON.stringify({ value }));
    return;
  }

  if (req.method === "GET" && url.pathname === "/courses") {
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

    res.writeHead(200, { "Content-Type": "application/json; charset=utf-8" });
    res.end(JSON.stringify(courses));
    return;
  }

  if (req.method === "GET" && url.pathname === "/schedule") {
    const schedule = [
      { date: "2026-12-01", course: "Node.js", topic: "Модуль http" },
      { date: "2026-12-03", course: "Node.js", topic: "Работа с файлами" },
      { date: "2026-12-05", course: "TypeScript", topic: "Базовые типы" },
      { date: "2026-12-08", course: "PostgreSQL", topic: "SELECT и WHERE" },
      { date: "2026-12-10", course: "Docker", topic: "Образы и контейнеры" },
      { date: "2026-12-12", course: "React", topic: "Компоненты" },
    ];

    const date = url.searchParams.get("date");
    const from = url.searchParams.get("from");
    const to = url.searchParams.get("to");

    const isValidDate = (s) =>
      /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(s));

    for (const [name, param] of Object.entries({ date, from, to })) {
      if (param !== null && !isValidDate(param)) {
        res.writeHead(400, { "Content-Type": "application/json; charset=utf-8" });
        res.end(JSON.stringify({ error: `Query parameter '${name}' must be in YYYY-MM-DD format` }));
        return;
      }
    }

    // Даты в формате YYYY-MM-DD можно сравнивать как строки
    const result = schedule.filter(
      (lesson) =>
        (date === null || lesson.date === date) &&
        (from === null || lesson.date >= from) &&
        (to === null || lesson.date <= to),
    );

    res.writeHead(200, { "Content-Type": "application/json; charset=utf-8" });
    res.end(JSON.stringify(result));
    return;
  }

  res.writeHead(404, { "Content-Type": "application/json; charset=utf-8" });
  res.end(JSON.stringify({ error: "Not found" }));
});

server.listen(PORT, () => {
  console.log(`Server is listening on http://localhost:${PORT}`);
});
