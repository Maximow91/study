import { setTimeout as wait } from "node:timers/promises";
import { telegramApiClient } from "../adapters/telegram-api-client.mjs";

// Логика бота: на каждое сообщение через 5 секунд отвечаем «кря-кря»
// и повторяем его текст.
// Не знает ни про HTTP, ни про формат Telegram, ни про расписание опроса.

export const echoMessageUseCase = {
  intro: "Кря-кря! Я за тобой повторяю:\n",
  replyDelayMs: 5000,

  buildReply(message) {
    return { chatId: message.chatId, intro: echoMessageUseCase.intro, quote: message.text };
  },

  async replyWithDelay(message) {
    await wait(echoMessageUseCase.replyDelayMs);
    await telegramApiClient.sendQuote(echoMessageUseCase.buildReply(message));
  },

  async replyToNewMessages() {
    const messages = await telegramApiClient.receiveMessages();

    // Ждём параллельно: каждый ответ уходит через 5 секунд,
    // а не через 5 секунд после предыдущего ответа.
    await Promise.all(messages.map(echoMessageUseCase.replyWithDelay));
    return messages;
  },

  // Для вебхука: апдейт пришёл сам, его не нужно запрашивать.
  // Апдейт для use case непрозрачен: разбирает его только адаптер.
  async replyToUpdate(update) {
    const message = telegramApiClient.parseUpdate(update);
    if (!message) return null;

    await echoMessageUseCase.replyWithDelay(message);
    return message;
  },
};
