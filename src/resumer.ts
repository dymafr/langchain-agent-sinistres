import { AIMessage, HumanMessage, SystemMessage } from "langchain";
import { modele } from "./modele.ts";

const CONSIGNES = `Tu résumes une déclaration de sinistre pour un gestionnaire.
N'ajoute rien qui ne soit pas dans la déclaration.`;

export async function resumer(declaration: string) {
  const reponse = await modele.invoke([
    new SystemMessage(CONSIGNES),
    // Deux exemples : à chaque fois la demande, puis la réponse attendue.
    new HumanMessage("Un feu de poubelle a noirci le mur du garage. Les pompiers l'ont éteint."),
    new AIMessage("Incendie | Garage | Mur noirci"),
    new HumanMessage("La grêle a percé le toit de la véranda, et la pluie a mouillé le tapis."),
    new AIMessage("Grêle | Véranda | Toit percé, tapis mouillé"),
    new HumanMessage(declaration),
  ]);
  if (reponse.response_metadata.normalized_finish_reason === "length") {
    throw new Error("Résumé coupé : la limite de jetons est atteinte.");
  }
  return reponse.text;
}

// npm run resumer : les dossiers de la console, résumés l'un après l'autre.
if (import.meta.main) {
  const { default: dossiers } = await import("../donnees/dossiers.json", { with: { type: "json" } });
  for (const dossier of dossiers) console.log(`${dossier.id}  ${await resumer(dossier.declaration)}`);
}
