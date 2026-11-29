// Слои зависят только сверху вниз: presentation → application → adapters.
// Каждый слой — объектный литерал, нижний слой ничего не знает о верхних.

import { telegramPollingServer } from "./presentation/telegram-polling-server.mjs";

telegramPollingServer.start();
