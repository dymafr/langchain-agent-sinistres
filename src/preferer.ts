// npm run preferer : ranger une préférence, puis ouvrir une conversation neuve.
import { randomUUID } from "node:crypto";
import { agent } from "./agent.ts";
import { contexteDe } from "./contexte.ts";
import { armoire, retenir } from "./preferences.ts";

const preference = process.argv[2];
if (preference) {
  await retenir(armoire, "c.dumont", "ordre", preference);
  console.log(`Rangé : ${preference}\n`);
}

const question = "Où en est ORM-2041 ?";
const { messages } = await agent.invoke(
  { messages: [{ role: "user", content: question }] },
  {
    context: await contexteDe("c.dumont"),
    configurable: { thread_id: randomUUID() }, // une conversation neuve
  },
);
console.log(`${question}\n→ ${messages.at(-1)!.text}`);
