// Des agents spécialisés : peu d'outils, peu de consignes.
import { createAgent } from "langchain";
import { budget } from "./budget.ts";
import { chercherClause } from "./clauses.ts";
import { confidentialite } from "./confidentialite.ts";
import { CONTEXTE } from "./contexte.ts";
import { modele } from "./modele.ts";
import { lireContrat, trouverDossier } from "./outils.ts";
import { robustesse } from "./robustesse.ts";

const COMMUNES = `Tu aides un gestionnaire d'Ormelune, assureur habitation.
Réponds seulement à la question, en deux phrases au plus,
en français, sans mise en forme.
S'il manque une information, dis laquelle, sans la deviner.`;

// Chaque spécialiste garde les protections de l'agent.
const protections = () => [
  ...confidentialite, ...robustesse, budget({ maximum: 10_000 }),
];

export const contrats = createAgent({
  name: "contrats",
  model: modele,
  systemPrompt: `${COMMUNES}
Tu dis ce que couvre un contrat. Si tu lis une clause,
cite son article.
Une garantie se juge à la date du sinistre : ne parle de la fin
du contrat que si l'on te donne cette date.`,
  tools: [trouverDossier, lireContrat, chercherClause],
  contextSchema: CONTEXTE,
  middleware: protections(),
}).withConfig({ recursionLimit: 100 });
