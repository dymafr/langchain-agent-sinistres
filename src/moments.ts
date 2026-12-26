// npm run moments : à quels moments un middleware intervient.
import { appendFileSync, mkdirSync } from "node:fs";
import { createAgent, createMiddleware, ToolMessage } from "langchain";
import { CONTEXTE, contexteDe } from "./contexte.ts";
import { modele } from "./modele.ts";
import { lireContrat, trouverDossier } from "./outils.ts";

const depuis = (debut: number) =>
  `${Math.round(performance.now() - debut)} ms`;

const journal = (nom: string) => createMiddleware({
  name: `Journal${nom}`,

  beforeAgent: () => console.log(`${nom} | l'agent commence`),
  beforeModel: ({ messages }) =>
    console.log(`${nom} |   avant le modèle : ${messages.length} message(s)`),
  afterModel: () => console.log(`${nom} |   après le modèle`),
  afterAgent: ({ messages }) => {
    console.log(`${nom} | l'agent a fini`);
    try {
      mkdirSync("journaux", { recursive: true });
      const jour = new Date().toISOString();
      appendFileSync("journaux/demandes.log",
        `${jour} ${nom} ${messages.length} messages\n`);
    } catch (erreur) {
      console.warn("Journal non écrit :", (erreur as Error).message);
    }
  },

  wrapModelCall: async (demande, appeler) => {
    const debut = performance.now();
    const reponse = await appeler(demande);
    console.log(`${nom} |     modèle : ${depuis(debut)}`);
    return reponse;
  },
  wrapToolCall: async (demande, appeler) => {
    const debut = performance.now();
    try {
      return await appeler(demande);
    } catch (erreur) {
      return new ToolMessage({
        content: (erreur as Error).message,
        tool_call_id: demande.toolCall.id ?? "",
        status: "error",
      });
    } finally {
      console.log(`${nom} |     ${demande.toolCall.name} : ${depuis(debut)}`);
    }
  },
});

const agent = createAgent({
  model: modele,
  systemPrompt: "Tu instruis des sinistres. Réponds en une phrase.",
  tools: [trouverDossier, lireContrat],
  contextSchema: CONTEXTE,
  middleware: [journal("A"), journal("B")],
});

const question = process.argv[2]
  ?? "Quelle est la franchise de Mme Valmont ?";
const { messages } = await agent.invoke(
  { messages: [{ role: "user", content: question }] },
  { context: await contexteDe("c.dumont") },
);
console.log(`\n${messages.at(-1)?.text}`);
