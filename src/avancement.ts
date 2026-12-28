// npm run avancement [2027-01-20] : où en sont les dossiers du serveur.
import { readFile } from "node:fs/promises";
import { session } from "./fourni/jetons.ts";
import { euros } from "./indemnite.ts";
import { clientDe } from "./serveur.ts";

const RELANCE = 15; // en jours
const STATUTS: Record<string, string> = {
  busy: "en cours", idle: "terminé", error: "en erreur",
};

export async function avancement(gestionnaire: string, jour = new Date()) {
  const fils = await clientDe(session.signer(gestionnaire)).threads.search({
    metadata: { graph_id: "instruction" },
    sortBy: "created_at", limit: 1000, // sinon, dix
  });
  return fils.map((fil) => {
    const debut = `${fil.metadata!.dossier} : `;
    const [question] = Object.values(fil.interrupts ?? {}).flat();
    if (!question) return debut + STATUTS[fil.status];
    const { piece, montant }: any = question.value;
    if (!piece) return `${debut}attend un accord, ${euros(montant)}`;
    // Le fil n'a plus bougé depuis que l'attente a commencé.
    const duree = jour.getTime() - Date.parse(fil.updated_at);
    const jours = Math.floor(duree / 86_400_000);
    const suite = jours >= RELANCE ? `, à relancer (${jours} jours)` : "";
    return `${debut}attend la pièce ${piece}${suite}`;
  });
}

if (import.meta.main) {
  const jour = process.argv[2] ? new Date(process.argv[2]) : new Date();
  const texte = await readFile("donnees/compagnie/gestionnaires.json", "utf8");
  for (const { identifiant, nom } of JSON.parse(texte)) {
    console.log(nom);
    const lignes = await avancement(identifiant, jour);
    for (const ligne of lignes) console.log(`  ${ligne}`);
  }
}
