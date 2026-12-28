// npm run harnais : la même question, avec et sans le harnais de Deep Agents.
import { createDeepAgent } from "deepagents";
import { AIMessage, createAgent, createMiddleware } from "langchain";
import { CONTEXTE, contexteDe } from "./contexte.ts";
import { modele } from "./modele.ts";
import { lireContrat } from "./outils.ts";

/** Montre ce qui part vers le modèle, à chaque appel. */
const mouchard = createMiddleware({
  name: "Mouchard",
  wrapModelCall: async (demande, appeler) => {
    const reponse = await appeler(demande);
    const lus = AIMessage.isInstance(reponse) && reponse.usage_metadata;
    if (lus) {
      const cache = lus.input_token_details?.cache_read ?? 0;
      console.log(`  ${lus.input_tokens} jetons lus, dont ${cache} en cache`);
    }
    const outils = demande.tools.map((outil) => outil.name).join(", ");
    console.log(`  outils : ${outils}`);
    return reponse;
  },
});

const reglages = {
  model: modele,
  systemPrompt: "Réponds en une phrase.",
  tools: [lireContrat],
  contextSchema: CONTEXTE,
  middleware: [mouchard],
};
const agents = {
  createAgent: createAgent(reglages),
  createDeepAgent: createDeepAgent(reglages),
};

const question = "Quelle est la franchise du dossier ORM-2041 ?";
const context = await contexteDe("c.dumont");
for (const [nom, agent] of Object.entries(agents)) {
  console.log(nom);
  const { messages } = await agent.invoke(
    { messages: [{ role: "user", content: question }] }, { context },
  );
  console.log(`  ${messages.at(-1)?.text}`);
}
