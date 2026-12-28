// npm run coordonner "question" ["suite"] : qui fait quoi, et à quel prix.
import { randomUUID } from "node:crypto";
import { AIMessage, HumanMessage, ToolMessage } from "langchain";
import { reseau } from "./artisans.ts";
import { enLigne, mesurer } from "./compteur.ts";
import { contexteDe } from "./contexte.ts";
import { agent } from "./coordinateur.ts";

const context = await contexteDe("c.dumont");
const configurable = { thread_id: randomUUID() }; // une seule conversation

for (const question of process.argv.slice(2)) {
  console.log(`\n# ${question}`);
  const mesure = await mesurer((callbacks) => agent.invoke(
    { messages: [{ role: "user", content: question }] },
    { context, callbacks, configurable },
  ));
  const { messages } = mesure.resultat;
  const debut = messages.findLastIndex((m) => HumanMessage.isInstance(m));
  for (const message of messages.slice(debut)) {
    if (ToolMessage.isInstance(message)) {
      console.log(`\n← ${message.name} : ${message.text}`);
    } else if (AIMessage.isInstance(message)) {
      for (const { name, args } of message.tool_calls ?? []) {
        console.log(`\n→ ${name} : ${args.demande ?? JSON.stringify(args)}`);
      }
    }
  }
  console.log(`\n${messages.at(-1)?.text}\n\n${enLigne(mesure)}`);
}
await reseau.close();
