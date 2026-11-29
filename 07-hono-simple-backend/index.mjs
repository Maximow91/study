// Слои зависят только сверху вниз: presentation → application → adapters.
// Каждый слой — объектный литерал, нижний слой ничего не знает о верхних.

import { httpServer } from "./presentation/http-server.mjs";

httpServer.start();
