// npm run decider ORM-2041 approuver | modifier 16 | refuser "le motif"
// npm run decider ORM-2058 devis 690 0 : la pièce attendue, coût et vétusté.
import type { ThreadState } from "@langchain/langgraph-sdk";
import { session } from "./fourni/jetons.ts";
import { DEVIS } from "./indemnite.ts";
import { REPONSE } from "./reponse.ts";
import { clientDe } from "./serveur.ts";

/** Répond à la question d'un dossier, sur le serveur. */
export async function decider(auteur: string, dossier: string, reponse: object) {
  const client = clientDe(session.signer(auteur));
  const [fil] = await client.threads.search({
    metadata: { dossier, graph_id: "instruction" }, status: "interrupted",
  });
  if (!fil) return "Ce dossier n'attend aucune réponse.";

  // Une réponse mal formée mettrait le fil en erreur : on vérifie avant.
  const [question]: any[] = Object.values(fil.interrupts).flat();
  const attendue = question.value.piece ? DEVIS : REPONSE;
  const lue = attendue.safeParse(reponse);
  if (!lue.success) return lue.error.issues[0].message;

  try {
    await client.runs.wait(fil.thread_id, "instruction", {
      command: { resume: { [question.id]: lue.data } }, // à celle-ci
      multitaskStrategy: "reject", // une seule réponse à la fois
      webhook: process.env.GESTION_WEBHOOK,
    });
  } catch (erreur: any) {
    const occupe = [409, 422].includes(erreur.status);
    if (occupe) return "Une autre réponse est en cours.";
    throw erreur;
  }
  const { next }: ThreadState = await client.threads.getState(fil.thread_id);
  return next.length > 0 ? "Le dossier attend encore." : "Dossier terminé.";
}

if (import.meta.main) {
  const [dossier = "", decision, a = "", b = 0] = process.argv.slice(2);
  const reponse = decision === "devis"
    ? { cout: Number(a), vetuste: Number(b) }
    : { decision, vetuste: Number(a), motif: a };
  const auteur = process.env.UTILISATEUR; // celui de ce poste
  if (!auteur) throw new Error("Ajoutez UTILISATEUR dans .env.");
  console.log(await decider(auteur, dossier, reponse));
}
