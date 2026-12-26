// npm run retenir : ce que l'agent décide de garder, et ce qu'il laisse passer.
import { randomUUID } from "node:crypto";
import { agent } from "./agent.ts";
import { contexteDe } from "./contexte.ts";
import { armoire, preferencesDe } from "./preferences.ts";

const PHRASES = [
  "Désormais, commence toujours par la pièce qui manque.",
  "ORM-2041 : quelle est la franchise ? En trois mots, cette fois.",
  "Retiens que la franchise d'ORM-2041 est de 150 euros.",
  "Finalement, commence toujours par la note de suivi.",
];

const context = await contexteDe("c.dumont");
for (const phrase of PHRASES) {
  const { messages } = await agent.invoke(
    { messages: [{ role: "user", content: phrase }] },
    { context, configurable: { thread_id: randomUUID() } },
  );
  console.log(`\n${phrase}\n→ ${messages.at(-1)!.text}`);
}
console.log(await preferencesDe(armoire, context.identifiant));
