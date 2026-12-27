// Le flux d'Agent Server arrive en JSON : les messages y sont de simples objets. Ce fichier leur rend leur classe, pour l'adaptateur.
import { AIMessage, AIMessageChunk, ToolMessage } from "@langchain/core/messages";
import type { CalculerCout, Mode } from "./adaptateur.ts";
import type { Evenement } from "./evenements.ts";

const enMessage = (m: any) => {
  if (m?.type === "tool") return new ToolMessage(m);
  if (m?.type === "AIMessageChunk" || (m?.type === "ai" && m.tool_call_chunks)) return new AIMessageChunk(m);
  return m?.type === "ai" ? new AIMessage(m) : m;
};

/** Le morceau, comme l'agent l'aurait donné sur place. */
export function relire(mode: Mode, donnees: any): unknown {
  if (mode === "messages") return [enMessage(donnees[0]), donnees[1]];
  if (mode === "tools" && donnees.event === "on_tool_end") return { ...donnees, output: enMessage(donnees.output) };
  return donnees;
}

/** Les appels au modèle. Sur place, un suivi les annonce ; ici, ils se lisent dans le flux : du premier morceau reçu au message complet. */
export function creerSuiviDistant(calculerCout?: CalculerCout) {
  const ouverts = new Map<string, string>();
  return function lire(mode: string, donnees: any): Evenement[] {
    if (mode === "messages") {
      const [{ id, type }, { ls_model_name: modele = "modèle inconnu" } = {} as any] = donnees;
      if (!id || ouverts.has(id) || !/^ai|^AI/.test(type)) return [];
      ouverts.set(id, modele);
      return [{ type: "modele.debut", modele, appelId: id }];
    }
    if (mode !== "updates") return [];
    return Object.values<any>(donnees).flatMap((ajout) => [ajout?.messages ?? []].flat()).flatMap((m: any): Evenement[] => {
      const modele = ouverts.get(m?.id), jetons = m?.usage_metadata;
      if (!modele || !jetons) return [];
      ouverts.delete(m.id);
      const usage = { entree: jetons.input_tokens, sortie: jetons.output_tokens, entreeEnCache: jetons.input_token_details?.cache_read ?? 0 };
      const cout = calculerCout?.({ modele, ...usage });
      return [{ type: "modele.fin", ...usage, ...(cout !== undefined && { cout }), appelId: m.id }];
    });
  };
}
