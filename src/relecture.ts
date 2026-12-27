// La relecture d'un avis : du code le contrôle, puis choisit la suite.
import { Command, END } from "@langchain/langgraph";
import { HumanMessage } from "langchain";
import type { BROUILLON } from "./redaction.ts";

const MOTS_MAX = 60;
const ESSAIS_MAX = 3;

/** Ce qu'il faut corriger. Une liste vide : l'avis convient. */
export function defautsDe(avis: string) {
  const defauts: string[] = [];
  const mots = avis.trim().split(/\s+/).length;
  if (mots > MOTS_MAX) {
    defauts.push(`${mots} mots, pour ${MOTS_MAX} au plus.`);
  }
  if (!/\b\d\.\d\b/.test(avis)) defauts.push("Aucun article cité.");
  return defauts;
}

type Suite = Command<
  unknown, typeof BROUILLON.Update, "conseiller" | typeof END
>;

/** Trois issues, et pour chacune : ce qu'on écrit, où l'on va. */
export function relire(
  { avis, essais }: { avis?: string; essais: number },
): Suite {
  const defauts = defautsDe(avis!);
  if (defauts.length === 0) {
    return new Command({ update: { defauts }, goto: END });
  }
  const liste = defauts.join(" ");
  if (essais >= ESSAIS_MAX) {
    const reserve = `${avis}\nÀ reprendre par une personne : ${liste}`;
    return new Command({ update: { defauts, avis: reserve }, goto: END });
  }
  const demande = `Contrôle de ton avis : ${liste}
Réécris-le en corrigeant ces défauts, sans parler du contrôle.`;
  return new Command({
    update: { defauts, messages: [new HumanMessage(demande)] },
    goto: "conseiller",
  });
}
