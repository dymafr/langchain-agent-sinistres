// Les outils de l'agent : des fonctions que le modèle peut demander.
import { readFile } from "node:fs/promises";
import { tool } from "langchain";
import * as z from "zod";

const REFERENCE = z.object({
  dossier: z.string().describe("Référence du dossier : ORM-2041"),
});

async function chercher(fichier: string, dossier: string) {
  const texte = await readFile(`donnees/compagnie/${fichier}`, "utf8");
  const fiches: { dossier: string }[] = JSON.parse(texte);
  const fiche = fiches.find((f) => f.dossier === dossier);
  return fiche ?? `Aucune fiche pour le dossier ${dossier}.`;
}

export const lireContrat = tool(
  ({ dossier }) => chercher("contrats.json", dossier),
  {
    name: "lire_contrat",
    description: `Lit le contrat de l'assuré :
formule, garanties, franchise et plafond.
À utiliser pour savoir si un sinistre est garanti.`,
    schema: REFERENCE,
  },
);

export const lireSuivi = tool(
  ({ dossier }) => chercher("suivi.json", dossier),
  {
    name: "lire_suivi",
    description: `Lit l'avancement d'un dossier :
état, pièces reçues et pièces attendues.
À utiliser pour savoir ce qui manque.`,
    schema: REFERENCE,
  },
);

// node src/outils.ts : un essai sans modèle.
if (import.meta.main) {
  console.log(await lireContrat.invoke({ dossier: "ORM-2041" }));
}
