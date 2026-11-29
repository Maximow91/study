// Слои зависят только сверху вниз: presentation → application → adapters.
// Каждый слой — объектный литерал, нижний слой ничего не знает о верхних.

import { telegramPollingService } from "./presentation/telegram-polling-service.mjs";

telegramPollingService.start();
