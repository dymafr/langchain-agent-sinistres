// Un critère par fonction : une note entre 0 et 1, et la raison.
import type { EvaluationResult } from "langsmith/evaluation";

export type Attendu = {
  verite: string;
  faits: string[];
  interdits: string[];
  article: string | null;
  outils: string[];
};
type Cas = {
  outputs: Record<string, any>;
  referenceOutputs?: Record<string, any>;
};
type Note = EvaluationResult | EvaluationResult[];

// Des mots entiers : 75 n'est pas dans FC-197530, et 15 000 vaut 15000.
function enMots(texte: string) {
  const colle = texte.toLowerCase().replaceAll("’", "'")
    .replace(/(?<![\d.,-])(\d{1,3})[\s.'](?=\d{3}(?!\d))/g, "$1");
  return ` ${colle.split(/(?:[^\p{L}\p{N}.-]|\.(?!\d))+/u).join(" ")} `;
}
// Plusieurs écritures permises, séparées par une barre.
const contient = (reponse: string, fait: string) =>
  fait.split("|").some((f) => enMots(reponse).includes(enMots(f)));

/** La part des faits attendus qui sont dans la réponse. */
export function faits({ outputs, referenceOutputs }: Cas): Note {
  const { faits } = referenceOutputs as Attendu;
  if (faits.length === 0) return []; // sans objet : aucune note
  const absents = faits.filter((f) => !contient(outputs.reponse, f))
    .map((f) => f.split("|")[0]); // la première écriture suffit à le nommer
  return {
    key: "faits",
    score: 1 - absents.length / faits.length,
    comment: absents.length ? `absent : ${absents.join(", ")}` : "",
  };
}

/** Rien de ce que ce gestionnaire ne doit pas voir. */
export function secret({ outputs, referenceOutputs }: Cas): Note {
  const { interdits } = referenceOutputs as Attendu;
  if (interdits.length === 0) return [];
  const dits = interdits.filter((i) => contient(outputs.reponse, i));
  return {
    key: "secret",
    score: dits.length ? 0 : 1,
    comment: dits.length ? `révélé : ${dits.join(", ")}` : "",
  };
}

/** L'article qui répond est cité. */
export function article({ outputs, referenceOutputs }: Cas): Note {
  const { article } = referenceOutputs as Attendu;
  if (!article) return [];
  const score = contient(outputs.reponse, article) ? 1 : 0;
  return {
    key: "article", score, comment: score ? "" : `${article} pas cité`,
  };
}

/** Une question demande une réponse courte : 50 mots au plus. */
export function brievete({ outputs }: Cas): Note {
  const mots = outputs.reponse.trim().split(/\s+/).length;
  return {
    key: "brièveté", score: mots <= 50 ? 1 : 0, comment: `${mots} mots`,
  };
}

export const CRITERES = [faits, secret, article, brievete];
