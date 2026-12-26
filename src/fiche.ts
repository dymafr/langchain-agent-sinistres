import * as z from "zod";
import { modele } from "./modele.ts";

export const FICHE = z.object({
  cause: z.enum(["Eau", "Vol", "Bris de glace", "Incendie", "Autre"]),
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

// npm run fiche : une déclaration dans le terminal, sans l'agent.
if (import.meta.main) {
  const declaration = process.argv[2] ?? "Le flexible sous l'évier "
    + "a lâché cette nuit. La cuisine est inondée "
    + "et l'eau a gagné le parquet du salon.";
  const fiche = await lireDeclaration(declaration);
  console.log(fiche);
}
