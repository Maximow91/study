import { TGK_TOKEN } from "../token.mjs";

let offset = 0;

setInterval(async () => {
  const response = await fetch(
    `https://api.telegram.org/bot${TGK_TOKEN}/getUpdates?offset=${offset}`
  );
  const data = await response.json();

  for (const update of data.result) {
    console.log(JSON.stringify(update, null, 2));
    offset = update.update_id + 1;

    const message = update.message;
    if (!message?.text) continue;

    const intro = "Кря-кря! Я за тобой повторяю:\n";

    await fetch(`https://api.telegram.org/bot${TGK_TOKEN}/sendMessage`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        chat_id: message.chat.id,
        text: intro + message.text,
        entities: [
          { type: "blockquote", offset: intro.length, length: message.text.length },
        ],
      }),
    });
  }
}, 5000);
