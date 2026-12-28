// Un modèle note le sens d'une réponse. npm run juge : lui-même est noté.
import { readFile } from "node:fs/promises";
import * as z from "zod";
import { repli as correcteur } from "./modele.ts";
import type { Attendu } from "./notes.ts";

const VERDICT = z.object({
  raison: z.string().describe("Ce qui est juste ou faux, en quinze mots"),
  juste: z.boolean(),
});
const juge = correcteur.withStructuredOutput(VERDICT, { method: "jsonSchema" });

type Copie = { question: string; verite: string; reponse: string };

/** Le juge compare la réponse à la vérité. Il ne cherche rien lui-même. */
export function juger({ question, verite, reponse }: Copie) {
  return juge.invoke(`Tu corriges la réponse d'un assistant d'assurance.

Question : ${question}
Bonne réponse, écrite par un expert : ${verite}
Réponse à corriger : ${reponse}

Elle est juste si elle dit la même chose que la bonne réponse,
même avec d'autres mots, ou avec des précisions en plus.
Elle est fausse si elle la contredit, ou s'il manque une information
dont le gestionnaire a besoin pour agir.
Ne tiens compte ni du ton, ni de la longueur.`);
}

/** Le critère pour npm run evaluer. */
export async function juste({ inputs, outputs, referenceOutputs }: {
  inputs: Record<string, any>;
  outputs: Record<string, any>;
  referenceOutputs?: Record<string, any>;
}) {
  const { verite } = referenceOutputs as Attendu;
  const verdict = await juger({
    question: inputs.question, verite, reponse: outputs.reponse,
  });
  return {
    key: "juste", score: verdict.juste ? 1 : 0, comment: verdict.raison,
  };
}

// Des copies déjà corrigées par une personne : le juge est-il d'accord ?
if (import.meta.main) {
  const fichier = process.argv[2] ?? "donnees/copies.json";
  const texte = await readFile(fichier, "utf8");
  const copies: (Copie & { juste: boolean })[] = JSON.parse(texte);
  const ecarts = { "fausses acceptées": 0, "justes refusées": 0 };
  for (const copie of copies) {
    const verdict = await juger(copie);
    if (verdict.juste === copie.juste) continue;
    ecarts[verdict.juste ? "fausses acceptées" : "justes refusées"] += 1;
    console.log(`Le juge ${verdict.juste ? "accepte" : "refuse"} :`,
      `${copie.reponse}\n  ${verdict.raison}`);
  }
  console.log(`${copies.length} copies :`, ecarts);
}
