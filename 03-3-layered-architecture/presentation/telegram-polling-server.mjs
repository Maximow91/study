import { echoMessageUseCase } from "../application/echo-message-use-case.mjs";

// Запускает бота по расписанию и показывает в консоли, что происходит.

export const telegramPollingServer = {
  intervalMs: 5000,

  async tick() {
    try {
      const messages = await echoMessageUseCase.replyToNewMessages();
      for (const message of messages) {
        console.log(JSON.stringify(message, null, 2));
      }
    } catch (error) {
      console.error(`Ошибка: ${error.message}`);
    }
  },

  start() {
    setInterval(telegramPollingServer.tick, telegramPollingServer.intervalMs);
  },
};
