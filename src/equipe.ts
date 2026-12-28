// L'équipe de l'expert : deux agents, chacun avec un seul travail.
import type { SubAgent } from "deepagents";
import { calculer } from "./calcul.ts";
import { LECTURE_SEULE } from "./droits.ts";

export const mesures: SubAgent = {
  name: "mesures",
  description: "Répond à une question précise sur un relevé de mesures. "
    + "Donner le chemin du relevé, celui de sa note, et la question.",
  systemPrompt: `Tu lis des relevés de mesures.
Lis les dix premières lignes, puis réponds avec calculer.
Une zone est sèche dès qu'elle reste sous le seuil écrit dans la note.
Réponds en trois phrases, sans liste : la réponse, puis sa preuve.`,
  tools: [calculer], // un relevé se calcule, il ne se lit pas
  permissions: LECTURE_SEULE,
};

export const controleur: SubAgent = {
  name: "controleur",
  description: "Contrôle les montants d'un rapport terminé. "
    + "Donner le chemin du rapport, et le dossier des pièces.",
  systemPrompt: `Tu contrôles un rapport que tu n'as pas écrit.
Lis la compétence chiffrer-dommages, puis applique ses règles :
refais chaque calcul, ligne par ligne, puis les totaux.
Ne modifie aucun fichier. Rends les erreurs, une phrase chacune,
avec la correction. Ne dis rien de ce qui est juste.`,
  tools: [],
  permissions: LECTURE_SEULE,
  skills: ["/competences/chiffrer-dommages/"], // celle-ci, et elle seule
};
