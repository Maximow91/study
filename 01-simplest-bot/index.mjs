import { TGK_TOKEN } from "../token.mjs";

const response = await fetch(`https://api.telegram.org/bot${TGK_TOKEN}/getUpdates`);
const data = await response.json();

if (!data.ok) {
  console.error(`Ошибка Telegram API ${data.error_code}: ${data.description}`);
  process.exit(1);
}

for (const update of data.result) {
  console.log(JSON.stringify(update, null, 2));
}
