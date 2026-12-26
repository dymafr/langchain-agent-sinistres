// npm run flux : la réponse et les étapes, au fur et à mesure.
import { randomUUID } from "node:crypto";
import { AIMessageChunk } from "langchain";
import { agent } from "./agent.ts";
import { contexteDe } from "./contexte.ts";

const declaration = `Déclaration pour le dossier ORM-2041 :
hier, le flexible du lave-vaisselle a lâché, la cuisine est inondée.`;

// npm run flux -- 4200 : l'agent s'arrête au bout de 4,2 secondes.
const limite = Number(process.argv[2] ?? 60_000);

const flux = await agent.stream(
  { messages: [{ role: "user", content: declaration }] },
  {
    context: await contexteDe("c.dumont"),
    configurable: { thread_id: randomUUID() },
    streamMode: ["updates", "custom", "messages"],
    signal: AbortSignal.timeout(limite),
  },
);

try {
  for await (const [mode, morceau] of flux) {
    if (mode === "updates") {
      for (const etape of Object.keys(morceau)) console.log(`\n[${etape}]`);
    } else if (mode === "custom") {
      console.log("Événement :", morceau);
    } else {
      const [message] = morceau;
      if (AIMessageChunk.isInstance(message)) process.stdout.write(message.text);
    }
  }
} catch (erreur) {
  const raison = erreur instanceof Error ? erreur.message : erreur;
  console.error("\n\nRéponse incomplète :", raison);
}
