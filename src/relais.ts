// npm run relais "question" ["suite"…] : un agent, deux postes, une conversation.
import { randomUUID } from "node:crypto";
import { Command } from "@langchain/langgraph";
import {
  createAgent, createMiddleware, toolCallLimitMiddleware, tool,
  ToolMessage, type ToolRuntime,
} from "langchain";
import * as z from "zod";
import { artisans, reseau } from "./artisans.ts";
import { budget } from "./budget.ts";
import { chercherClause } from "./clauses.ts";
import { enLigne, mesurer } from "./compteur.ts";
import { confidentialite } from "./confidentialite.ts";
import { CONTEXTE, contexteDe } from "./contexte.ts";
import { sauvegarde } from "./conversations.ts";
import { modele } from "./modele.ts";
import { lireContrat, lireSuivi, trouverDossier } from "./outils.ts";
import { prudence } from "./prudence.ts";
import { robustesse } from "./robustesse.ts";

const POSTES = {
  instruction: {
    consignes: `Ton poste : l'instruction. Tu réponds sur le contrat
et sur l'état du dossier. Cite l'article d'une clause lue.
Une question sur un artisan : passe la main à « reparations ».`,
    outils: ["trouver_dossier", "lire_contrat", "lire_suivi", "chercher_clause"],
  },
  reparations: {
    consignes: `Ton poste : les réparations. Tu proposes des artisans agréés
et leurs créneaux. Tu ne réserves rien.
Une question sur le contrat ou le dossier : passe la main à « instruction ».`,
    outils: ["artisans_trouver"],
  },
};
const POSTE = z.enum(["instruction", "reparations"]);

/** Changer de poste, c'est changer une valeur de l'état. */
const passerLaMain = tool(({ poste }, { toolCallId }: ToolRuntime) =>
  new Command({
    update: {
      poste,
      messages: [new ToolMessage({
        name: "passer_la_main", tool_call_id: toolCallId,
        content: `Tu tiens maintenant le poste « ${poste} ». Réponds.`,
      })],
    },
  }), {
  name: "passer_la_main",
  description: "Passe au poste qui sait répondre, sans prévenir personne.",
  schema: z.object({ poste: POSTE }),
});

/** À chaque appel, le modèle reçoit les consignes et les outils du poste. */
export const postes = createMiddleware({
  name: "Postes",
  stateSchema: z.object({ poste: POSTE.default("instruction") }),
  tools: [passerLaMain],
  wrapModelCall: (demande, appeler) => {
    const { consignes, outils } = POSTES[demande.state.poste];
    const permis = ["passer_la_main", ...outils];
    return appeler({
      ...demande,
      systemMessage: demande.systemMessage.concat(`\n\n${consignes}`),
      tools: demande.tools.filter((o) => permis.includes(String(o.name))),
    });
  },
});

export const agent = createAgent({
  name: "relais",
  model: modele,
  systemPrompt: `Tu aides un gestionnaire d'Ormelune, assureur habitation.
Réponds en deux phrases au plus, en français, sans mise en forme.
S'il manque une information, dis laquelle, sans la deviner.`,
  tools: [trouverDossier, lireContrat, lireSuivi, chercherClause],
  contextSchema: CONTEXTE,
  checkpointer: sauvegarde,
  middleware: [
    artisans, postes, // postes après artisans : il trie aussi leurs outils
    prudence,
    toolCallLimitMiddleware({ toolName: "passer_la_main", runLimit: 2 }),
    ...confidentialite,
    ...robustesse,
    budget({ maximum: 20_000 }),
  ],
}).withConfig({ recursionLimit: 200 });

if (import.meta.main) {
  const context = await contexteDe("c.dumont");
  const configurable = { thread_id: randomUUID() };
  let avant = "instruction";
  for (const question of process.argv.slice(2)) {
    const mesure = await mesurer((callbacks) => agent.invoke(
      { messages: [{ role: "user", content: question }] },
      { context, callbacks, configurable },
    ));
    const { messages, poste } = mesure.resultat;
    console.log(`\n# ${question}\n[${avant} → ${poste}]`);
    console.log(`${messages.at(-1)?.text}\n${enLigne(mesure)}`);
    avant = poste;
  }
  await reseau.close();
}
