// L'agent principal : il confie chaque question à un spécialiste.
import { createAgent, dynamicSystemPromptMiddleware } from "langchain";
import { budget } from "./budget.ts";
import { confidentialite } from "./confidentialite.ts";
import { situation } from "./consignes.ts";
import { CONTEXTE, type Contexte } from "./contexte.ts";
import { sauvegarde } from "./conversations.ts";
import { demanderPiece } from "./demandes.ts";
import { modele } from "./modele.ts";
import { prudence } from "./prudence.ts";
import { robustesse } from "./robustesse.ts";
import {
  confierA, contrats, reparations, suivi,
} from "./specialistes.ts";
import { validation } from "./validation.ts";

const CONSIGNES = `# Rôle
Tu aides un gestionnaire à instruire les sinistres d'Ormelune,
un assureur habitation. Tu proposes, il décide.

# Tes spécialistes
Confie-leur chaque question sur un dossier, sans l'élargir.
Plusieurs questions sans lien : confie-les en même temps.

# Règles
- Réponds avec ce qu'ils ont écrit, sans rien ajouter ni changer.
- Garde les articles, les noms et les dates qu'ils citent.
- Si l'un d'eux n'a pas trouvé, dis-le.

# Forme
Une phrase par question, en français, sans mise en forme.`;

export const agent = createAgent({
  name: "coordinateur",
  model: modele,
  systemPrompt: CONSIGNES,
  tools: [
    confierA(contrats, `Ce que couvre un contrat : garanties, exclusions,
franchise, plafond, délais.`),
    confierA(suivi, `Où en est un dossier : état, pièces reçues
ou attendues, dernier courrier.`),
    confierA(reparations, `Les artisans agréés dans une commune,
et leurs prochains créneaux.`),
    demanderPiece, // une action reste ici, avec son accord
  ],
  contextSchema: CONTEXTE,
  checkpointer: sauvegarde,
  middleware: [
    dynamicSystemPromptMiddleware<Contexte>((_etat, runtime) =>
      situation(new Date(), runtime.context.nom)),
    prudence, validation,
    ...confidentialite,
    ...robustesse,
    budget({ maximum: 20_000 }), // les siens seulement
  ],
}).withConfig({ recursionLimit: 200 });
