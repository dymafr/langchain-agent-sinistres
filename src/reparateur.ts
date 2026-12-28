// Écrire à l'agent d'un réparateur, par le protocole A2A.
import { randomUUID } from "node:crypto";
import { SendMessageRequest, taskStateToJSON, type Part } from "@a2a-js/sdk";
import { ClientFactory } from "@a2a-js/sdk/client";
import { signer } from "./fourni/jetons.ts";

const ADRESSE = process.env.REPARATEUR_URL ?? "http://127.0.0.1:4300";

const texte = (parties: Part[] = []) => parties
  .map(({ content }) => (content?.$case === "text" ? content.value : ""))
  .join("\n");

/** Sa carte : qui il est, et ce qu'il sait faire. */
export const joindre = () => new ClientFactory().createFromUrl(ADRESSE);

/** Un message, au nom d'un gestionnaire. `tache` : celle qui attend. */
export async function ecrireAuReparateur(
  message: string, identifiant: string, tache?: string,
) {
  const client = await joindre();
  const recu = await client.sendMessage(SendMessageRequest.fromJSON({
    message: {
      messageId: randomUUID(),
      role: "ROLE_USER",
      parts: [{ text: message }],
      taskId: tache, // absent : une nouvelle demande
    },
  }), {
    serviceParameters: { Authorization: `Bearer ${signer(identifiant)}` },
  });

  if (!("status" in recu)) { // un simple message, sans tâche
    return { etat: "TASK_STATE_COMPLETED", texte: texte(recu.parts) };
  }
  const { id, status, artifacts } = recu;
  return {
    tache: id,
    etat: taskStateToJSON(status!.state),
    texte: texte(artifacts.at(-1)?.parts ?? status?.message?.parts),
  };
}
