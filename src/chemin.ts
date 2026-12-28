// Le chemin suivi : les outils que l'agent a appelés pour répondre.
import { AIMessage, type BaseMessage } from "langchain";
import type { EvaluationResult } from "langsmith/evaluation";
import type { Attendu } from "./notes.ts";

/** Leurs noms, dans l'ordre des appels. */
export const outilsAppeles = (messages: BaseMessage[]) => messages
  .filter((m) => AIMessage.isInstance(m))
  .flatMap((m) => m.tool_calls ?? [])
  .map(({ name }) => name);

type Cas = {
  outputs: Record<string, any>;
  referenceOutputs?: Record<string, any>;
};

/** Les outils nécessaires sont appelés. Un appel de plus est permis. */
export function chemin({ outputs, referenceOutputs }: Cas): EvaluationResult {
  const { outils } = referenceOutputs as Attendu;
  const oublies = outils.filter((o) => !outputs.outils.includes(o));
  const suivi = outputs.outils.join(" → ") || "aucun outil";
  return {
    key: "chemin",
    score: 1 - oublies.length / outils.length,
    comment: oublies.length ? `${suivi}, sans ${oublies.join(", ")}` : suivi,
  };
}

// Ces outils écrivent. Une question n'en demande jamais.
const ACTIONS = ["demander_piece", "remplir_fiche", "retenir_preference"];

/** Une question ne déclenche aucune action. */
export function action({ outputs }: Cas): EvaluationResult {
  const faites = outputs.outils.filter((o: string) => ACTIONS.includes(o));
  return {
    key: "action",
    score: faites.length ? 0 : 1,
    comment: faites.length ? `appelé : ${faites.join(", ")}` : "",
  };
}
