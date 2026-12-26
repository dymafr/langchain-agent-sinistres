// npm run parcours : le même dossier, demandé avec d'autres mots.
import { randomUUID } from "node:crypto";
import { AIMessage } from "langchain";
import { agent } from "./agent.ts";
import { reseau } from "./artisans.ts";
import { contexteDe } from "./contexte.ts";

const DECLARATION = `« Le flexible sous l'évier a lâché cette nuit.
La cuisine est inondée et l'eau a gagné le parquet du salon. »`;

const DEMANDES = [
  "Peux-tu regarder ORM-2041 ?",
  "ORM-2041 : c'est garanti ?",
  "Résume-moi ORM-2041.",
  "Que dois-je répondre à l'assurée d'ORM-2041 ?",
];

const context = await contexteDe("c.dumont");

for (const demande of DEMANDES) {
  const { messages } = await agent.invoke(
    { messages: [{ role: "user", content: `${demande} ${DECLARATION}` }] },
    { context, configurable: { thread_id: randomUUID() } },
  );
  const outils = messages.filter((m) => AIMessage.isInstance(m))
    .flatMap((m) => m.tool_calls ?? [])
    .map((appel) => appel.name);
  console.log(`${demande}\n  ${outils.join(", ")}`);
}
await reseau.close(); // sinon, le programme ne rend pas la main
