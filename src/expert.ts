// L'expert : un agent pour les travaux longs, avec Deep Agents.
import { createDeepAgent } from "deepagents";
import { todoListMiddleware } from "langchain";
import { budget } from "./budget.ts";
import { CONTEXTE } from "./contexte.ts";
import { dossiers } from "./dossiers.ts";
import { modeleLong } from "./modele.ts";
import { lireContrat } from "./outils.ts";

const CONSIGNES = `Tu es expert en sinistres chez Ormelune, un assureur habitation.
Tu écris pour un gestionnaire, qui décide. En français, sans détour.
S'il manque une information, dis laquelle, sans la deviner.
Un fichier long ne se lit pas en entier : cherche dedans avec grep.
Travaille seul, sans déléguer.`;

export const expert = createDeepAgent({
  model: modeleLong,
  systemPrompt: CONSIGNES,
  tools: [lireContrat],
  contextSchema: CONTEXTE,
  backend: dossiers,
  middleware: [
    todoListMiddleware(), // le plan de travail
    budget({ maximum: 500_000 }), // jetons par mission
  ],
});
