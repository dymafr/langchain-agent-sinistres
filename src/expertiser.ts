// npm run expertiser : confie un dossier à l'expert, qui range son rapport.
// Une autre mission : npm run expertiser -- "Quelle est la franchise…"
import { randomUUID } from "node:crypto";
import { Command, INTERRUPT, isInterrupted } from "@langchain/langgraph";
import type { HITLRequest } from "langchain";
import { contexteDe } from "./contexte.ts";
import { expert } from "./expert.ts";
import { suivre } from "./suivre.ts";
import { decider } from "./terminal.ts";

const mission = process.argv[2]
  ?? "Rédige le rapport d'expertise du dossier ORM-2041.";
const fil = {
  context: await contexteDe("c.dumont"),
  configurable: { thread_id: randomUUID() },
};
const messages = [{ role: "user", content: mission }];
let fin = await suivre(expert, { messages }, fil);

// L'agent s'est arrêté pour un accord : une personne décide, il reprend.
while (isInterrupted<HITLRequest>(fin)) {
  const decisions = await decider(fin[INTERRUPT][0]!.value!);
  fin = await suivre(expert, new Command({ resume: { decisions } }), fil);
}
console.log(fin?.messages.at(-1)?.text);
