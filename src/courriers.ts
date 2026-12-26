// Les courriers reçus : du texte écrit par d'autres.
import { readFile } from "node:fs/promises";
import { tool } from "langchain";
import * as z from "zod";
import { verifierAcces, type Execution } from "./contexte.ts";

type Courrier = { dossier: string; de: string; texte: string };

export const lireCourrier = tool(
  async ({ dossier }, execution: Execution) => {
    verifierAcces(dossier, execution);
    const texte = await readFile("donnees/compagnie/courriers.json", "utf8");
    const courriers: Courrier[] = JSON.parse(texte);
    const recu = courriers.find((c) => c.dossier === dossier);
    if (!recu) return `Aucun courrier pour le dossier ${dossier}.`;
    // Du JSON : le texte d'un autre reste dans son champ.
    return { source: "courrier reçu", de: recu.de, texte: recu.texte };
  },
  {
    name: "lire_courrier",
    description: `Lit le dernier courrier reçu pour un dossier :
un devis, une lettre de l'assuré.`,
    schema: z.object({
      dossier: z.string().describe("Référence du dossier : ORM-0000"),
    }),
  },
);
