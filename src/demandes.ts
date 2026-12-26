// Demander une pièce à l'assuré : le seul endroit où l'agent écrit.
import { tool } from "langchain";
import * as z from "zod";
import { ecrire } from "./base.ts";
import { verifierAcces, verifierDemande, type Execution } from "./contexte.ts";

const PIECES = ["Devis", "Facture", "Photos", "Dépôt de plainte"] as const;

export const demanderPiece = tool(
  async ({ dossier, piece }, execution: Execution) => {
    verifierAcces(dossier, execution);
    verifierDemande(execution);
    const ajoutees = await ecrire(
      `insert into demandes (dossier, piece, demandeur)
       values ($1, $2, $3)
       on conflict (dossier, piece) do nothing
       returning piece`,
      [dossier, piece, execution.context.identifiant],
    );
    if (!ajoutees.length) {
      return `Déjà demandée : ${piece}, dossier ${dossier}. Rien n'a changé.`;
    }
    return `Demande enregistrée : ${piece}, dossier ${dossier}.`;
  },
  {
    name: "demander_piece",
    description: `Demande une pièce à l'assuré.
À utiliser seulement si le gestionnaire le demande.`,
    schema: z.object({
      dossier: z.string().describe("Référence du dossier : ORM-0000"),
      piece: z.enum(PIECES),
    }),
  },
);
