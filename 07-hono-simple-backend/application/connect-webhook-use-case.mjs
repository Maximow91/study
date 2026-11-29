import { telegramApiClient } from "../adapters/telegram-api-client.mjs";

// Подключает бота к вебхуку: Telegram будет присылать апдейты на url
// и прикладывать к каждому secretToken.
// Не знает ни про HTTP-сервер, ни про формат запроса к Telegram.

export const connectWebhookUseCase = {
  async connect({ url, secretToken }) {
    await telegramApiClient.setWebhook({ url, secretToken });
  },
};
