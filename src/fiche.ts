import { readFile } from "node:fs/promises";
import { tool } from "langchain";
import * as z from "zod";
import { verifierAcces, type Execution } from "./contexte.ts";
import { modele } from "./modele.ts";

export const FICHE = z.object({
  cause: z.enum(["Eau", "Vol", "Bris de glace", "Incendie", "Autre"])
    .describe("La garantie visée. Vitre cassée, même par l'orage : bris"),
  date: z.string().nullable()
    .describe("Date du sinistre, AAAA-MM-JJ, null si inconnue"),
  zones: z.array(z.object({
    piece: z.string().describe("Nom de la pièce : Cuisine, Salon"),
    dommage: z.string().nullable()
      .describe("Ce qui est abîmé, en trois mots, null si inconnu"),
  })),
  blesses: z.boolean().nullable()
    .describe("Une personne est-elle blessée ? null si non dit"),
});

export type Fiche = z.infer<typeof FICHE>;

const extraire = modele.withStructuredOutput(FICHE);

export async function lireDeclaration(texte: string): Promise<Fiche> {
  return extraire.invoke(texte);
}

async function piecesDuLogement(dossier: string): Promise<string[]> {
  const plans = JSON.parse(await readFile("donnees/plans.json", "utf8"));
  if (!plans[dossier]) throw new Error(`Dossier inconnu : ${dossier}.`);
  return plans[dossier].pieces.map(([nom]: [string]) => nom);
}

export const remplirFiche = tool(
  async ({ dossier, ...fiche }, execution: Execution) => {
    verifierAcces(dossier, execution);
    const pieces = await piecesDuLogement(dossier);
    const inconnue = fiche.zones.find((z) => !pieces.includes(z.piece));
    if (inconnue) {
      throw new Error(`Pièce inconnue : ${inconnue.piece}.
Pièces de ce logement : ${pieces.join(", ")}.
Si aucune ne convient, retire cette zone et dis-le.`);
    }
    return ["Fiche remplie.", { fiche }];
  },
  {
    name: "remplir_fiche",
    description: `Remplit la fiche d'un sinistre d'après sa déclaration.
À utiliser une fois par déclaration, jamais pour une question.`,
    schema: FICHE.extend({
      dossier: z.string().describe("Référence du dossier : ORM-0000"),
    }),
    responseFormat: "content_and_artifact",
  },
);

// npm run fiche : une déclaration dans le terminal, sans l'agent.
if (import.meta.main) {
  const declaration = process.argv[2] ?? "Le flexible sous l'évier "
    + "a lâché cette nuit. La cuisine est inondée "
    + "et l'eau a gagné le parquet du salon.";
  const fiche = await lireDeclaration(declaration);
  console.log(fiche);
}
