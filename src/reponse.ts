// Ce qu'une personne peut répondre à une demande d'accord.
import * as z from "zod";

const VETUSTE = "La vétusté est un nombre, de 0 à 100.";

export const REPONSE = z.discriminatedUnion("decision", [
  z.object({ decision: z.literal("approuver") }),
  z.object({
    decision: z.literal("modifier"),
    vetuste: z.number(VETUSTE).min(0, VETUSTE).max(100, VETUSTE),
  }),
  z.object({
    decision: z.literal("refuser"),
    motif: z.string().min(10, "Écrivez le motif, en une phrase."),
  }),
], "Répondez par approuver, modifier ou refuser.");

/** La réponse, avec son auteur et sa date : notre programme les ajoute. */
export const REPONSE_SIGNEE = REPONSE.and(z.object({
  auteur: z.string(),
  le: z.iso.datetime(),
}));
export type ReponseSignee = z.infer<typeof REPONSE_SIGNEE>;
