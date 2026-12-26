// Le modèle dépend du dossier, les outils dépendent de la personne.
import { AIMessage, createMiddleware, type BaseMessage } from "langchain";
import * as z from "zod";
import { CONTEXTE } from "./contexte.ts";
import type { Fiche } from "./fiche.ts";
import { repli as expert } from "./modele.ts";

const DELICATS: Fiche["cause"][] = ["Vol", "Incendie"];

/** Un vol, un incendie ou un blessé : l'agent l'a écrit dans la fiche. */
export function estDelicat(messages: BaseMessage[], avant = false) {
  const appels = messages.filter((m) => AIMessage.isInstance(m))
    .flatMap((m) => m.tool_calls ?? []);
  const fiche = appels.findLast((a) => a.name === "remplir_fiche")?.args;
  if (!fiche) return avant; // la fiche a pu être résumée
  return DELICATS.includes(fiche.cause) || fiche.blesses === true;
}

export const modeleSelonDossier = createMiddleware({
  name: "ModeleSelonDossier",
  stateSchema: z.object({ _delicat: z.boolean().default(false) }),
  afterModel: ({ messages, _delicat }) => ({
    _delicat: estDelicat(messages, _delicat),
  }),
  wrapModelCall: (demande, appeler) => {
    if (!demande.state._delicat) return appeler(demande);
    return appeler({ ...demande, model: expert });
  },
});

export const outilsSelonDroits = createMiddleware({
  name: "OutilsSelonDroits",
  contextSchema: CONTEXTE,
  wrapModelCall: (demande, appeler) => {
    if (demande.runtime.context.peutDemander) return appeler(demande);
    const tools = demande.tools.filter((o) => o.name !== "demander_piece");
    return appeler({ ...demande, tools });
  },
});
