import { telegramApiClient } from "../adapters/telegram-api-client.mjs";

// Логика бота: на каждое сообщение отвечаем «кря-кря» и повторяем его текст.
// Не знает ни про HTTP, ни про формат Telegram, ни про расписание.

export const echoMessageUseCase = {
  intro: "Кря-кря! Я за тобой повторяю:\n",

  buildReply(message) {
    return { chatId: message.chatId, intro: echoMessageUseCase.intro, quote: message.text };
  },

  async replyToNewMessages() {
    const messages = await telegramApiClient.receiveMessages();

    for (const message of messages) {
      await telegramApiClient.sendQuote(echoMessageUseCase.buildReply(message));
    }
    return messages;
  },
};
