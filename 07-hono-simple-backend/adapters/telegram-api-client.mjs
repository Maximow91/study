import { TGK_TOKEN } from "../../token.mjs";

// Единственное место, которое знает про Telegram Bot API: адреса, offset,
// формат апдейтов и entities. Наружу отдаёт простые объекты { chatId, text }.

export const telegramApiClient = {
  baseUrl: `https://api.telegram.org/bot${TGK_TOKEN}`,
  offset: 0,

  async call(method, params) {
    const response = await fetch(`${telegramApiClient.baseUrl}/${method}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(params),
    });
    const data = await response.json();

    if (!data.ok) {
      throw new Error(`Telegram ${method}: ${data.error_code} ${data.description}`);
    }
    return data.result;
  },

  async receiveMessages() {
    const updates = await telegramApiClient.call("getUpdates", {
      offset: telegramApiClient.offset,
    });

    const messages = [];
    for (const update of updates) {
      telegramApiClient.offset = update.update_id + 1;

      const message = telegramApiClient.parseUpdate(update);
      if (message) messages.push(message);
    }
    return messages;
  },

  // Апдейт Telegram → { chatId, text }, или null, если в нём нет текста
  parseUpdate(update) {
    const text = update.message?.text;
    return text ? { chatId: update.message.chat.id, text } : null;
  },

  async setWebhook({ url, secretToken }) {
    await telegramApiClient.call("setWebhook", { url, secret_token: secretToken });
  },

  async sendQuote({ chatId, intro, quote }) {
    await telegramApiClient.call("sendMessage", {
      chat_id: chatId,
      text: intro + quote,
      entities: [{ type: "blockquote", offset: intro.length, length: quote.length }],
    });
  },
};
