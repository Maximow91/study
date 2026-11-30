import { setTimeout as wait } from "node:timers/promises";
import { telegramApiClient } from "../adapters/telegram-api-client.mjs";

export const echoMessageUseCase = {
  replyDelayMs: 5000,

  async execute({ chatId, text }) {
    await wait(echoMessageUseCase.replyDelayMs);
    await telegramApiClient.sendMessage(chatId, `🦆 I repeat after you: ${text}`);
  },
};
