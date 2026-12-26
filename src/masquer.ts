// npm run masquer : ce que le modèle lit, message par message.
import { createAgent } from "langchain";
import { confidentialite } from "./confidentialite.ts";
import { CONTEXTE, contexteDe } from "./contexte.ts";
import { modele } from "./modele.ts";
import { lireSuivi } from "./outils.ts";

const QUESTION = `Que manque-t-il au dossier ORM-2041 ? L'assurée écrit :
« Rappelez-moi au 06 39 98 12 34 ou à ines.valmont@courriel.example.
Mon IBAN : FR76 9999 9000 0112 3456 7890 189. »`;

const agent = createAgent({
  model: modele,
  systemPrompt: "Réponds en une phrase courte, sans mise en forme.",
  tools: [lireSuivi],
  contextSchema: CONTEXTE,
  middleware: confidentialite,
});

const { messages } = await agent.invoke(
  { messages: [{ role: "user", content: QUESTION }] },
  { context: await contexteDe("c.dumont") },
);
for (const m of messages) {
  if (m.text) console.log(`[${m.type}] ${m.text}`);
}
