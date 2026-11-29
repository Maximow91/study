import { TGK_TOKEN } from "../token.mjs";


setInterval(async () => {
const response = await fetch(`https://api.telegram.org/bot${TGK_TOKEN}/getUpdates`);
const data = await response.json();

for (const update of data.result) {
  console.log(JSON.stringify(update, null, 2));
}
},10000)