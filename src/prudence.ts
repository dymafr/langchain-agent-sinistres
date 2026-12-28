// Après la lecture d'un texte venu de l'extérieur, l'agent n'agit plus.
import { isDeepStrictEqual } from "node:util";
import {
  AIMessage, createMiddleware, HumanMessage, ToolMessage, type BaseMessage,
} from "langchain";

// Ces outils rapportent un texte écrit par un inconnu.
// Le spécialiste « suivi » lit les courriers : sa réponse aussi.
const EXTERIEURS = ["lire_courrier", "suivi", "demander_devis"];
// Ces outils modifient quelque chose, ou écrivent à l'extérieur.
const ACTIONS = [
  "demander_piece", "retenir_preference", "artisans_trouver",
  "reparations",
];

const estResume = (m: BaseMessage) =>
  m.additional_kwargs.lc_source === "summarization";

// Un résumé a pu avaler un courrier : on le traite comme un courrier.
const lu = (messages: BaseMessage[]) => messages.some((m) => estResume(m)
  || (ToolMessage.isInstance(m) && EXTERIEURS.includes(m.name ?? "")));

// Le résumé et le contrôle des montants écrivent aussi des messages humains.
const duGestionnaire = (m: BaseMessage) =>
  HumanMessage.isInstance(m) && m.name !== "controle" && !estResume(m);

/** Après un courrier, une action attend un « oui » du gestionnaire,
 * donné juste après une première demande identique. */
export function aConfirmer(
  messages: BaseMessage[], action: { name: string; args: unknown },
) {
  if (!lu(messages)) return false;
  const derniere = messages.findLastIndex(duGestionnaire);
  if (derniere < 0 || lu(messages.slice(derniere))) return true;
  if (!/^\s*(oui|je confirme)\b/i.test(messages[derniere]!.text)) return true;

  const avant = messages.slice(0, derniere);
  const debut = Math.max(0, avant.findLastIndex(duGestionnaire));
  const demandee = avant.slice(debut).some((m) => AIMessage.isInstance(m)
    && m.tool_calls?.some(({ name, args }) =>
      name === action.name && isDeepStrictEqual(args, action.args)));
  return !demandee;
}

export const prudence = createMiddleware({
  name: "Prudence",
  wrapToolCall: (demande, appeler) => {
    const { toolCall, state } = demande;
    const { name, id } = toolCall;
    if (!ACTIONS.includes(name)) return appeler(demande);
    if (!aConfirmer(state.messages, toolCall)) return appeler(demande);
    return new ToolMessage({
      name, tool_call_id: id!, status: "error",
      content: `Refusé : cette conversation contient un courrier.
Cette action attend l'accord du gestionnaire.`,
    });
  },
});
