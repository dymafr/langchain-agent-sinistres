// Les outils de l'agent : des fonctions que le modèle peut demander.
import { readFile } from "node:fs/promises";
import { tool } from "langchain";
import * as z from "zod";
import { interroger } from "./base.ts";
import { contexteDe, verifierAcces, type Execution } from "./contexte.ts";

const REFERENCE = z.object({
  dossier: z.string().describe("Référence du dossier : ORM-0000"),
});

async function chercher(fichier: string, dossier: string) {
  const texte = await readFile(`donnees/compagnie/${fichier}`, "utf8");
  const fiches: { dossier: string }[] = JSON.parse(texte);
  const fiche = fiches.find((f) => f.dossier === dossier);
  return fiche ?? `Aucune fiche pour le dossier ${dossier}.`;
}

export const lireContrat = tool(
  async ({ dossier }, execution: Execution) => {
    verifierAcces(dossier, execution);
    const [contrat] = await interroger(
      `select c.numero as contrat, c.formule, c.garanties,
         to_char(c.fin, 'YYYY-MM-DD') as valable_jusqu_au,
         to_char(d.survenu_le, 'YYYY-MM-DD') as sinistre_survenu_le,
         c.franchise as franchise_en_euros,
         c.plafond as plafond_en_euros
       from dossiers d join contrats c on c.numero = d.contrat
       where d.reference = $1`,
      [dossier],
    );
    if (!contrat) return `Aucun contrat pour le dossier ${dossier}.`;
    execution.writer?.({ type: "contrat.lu", contrat });
    return contrat;
  },
  {
    name: "lire_contrat",
    description: `Lit le contrat de l'assuré :
formule, garanties, franchise et plafond.
À utiliser pour savoir si un sinistre est garanti.`,
    schema: REFERENCE,
  },
);

export const lireSuivi = tool(
  ({ dossier }, execution: Execution) => {
    verifierAcces(dossier, execution);
    return chercher("suivi.json", dossier);
  },
  {
    name: "lire_suivi",
    description: `Lit l'avancement d'un dossier :
état, pièces reçues et pièces attendues.
À utiliser pour savoir ce qui manque.`,
    schema: REFERENCE,
  },
);

export const trouverDossier = tool(
  async ({ nom }, { context }: Execution) => {
    const dossiers = await interroger(
      `select d.reference, c.assure, d.titre
       from dossiers d join contrats c on c.numero = d.contrat
       where c.assure ilike '%' || $1 || '%'
         and d.reference = any($2)
       order by d.reference limit 10`,
      [nom, context.dossiers],
    );
    if (!dossiers.length) {
      return `Aucun dossier au nom de ${nom} parmi ceux de ce gestionnaire.`;
    }
    return dossiers;
  },
  {
    name: "trouver_dossier",
    description: `Trouve les dossiers d'un assuré par son nom.
À utiliser si l'on ne donne pas la référence.`,
    schema: z.object({
      nom: z.string().describe("Nom de famille seul, sans Mme ni M."),
    }),
  },
);

export const mesDossiers = tool(
  (_, { context }: Execution) => interroger(
    `select d.reference, c.assure, d.titre
     from dossiers d join contrats c on c.numero = d.contrat
     where d.reference = any($1) order by d.reference`,
    [context.dossiers],
  ),
  {
    name: "mes_dossiers",
    description: "Liste les dossiers du gestionnaire connecté.",
    schema: z.object({}),
  },
);

// node src/outils.ts : un essai sans modèle.
if (import.meta.main) {
  const context = await contexteDe("c.dumont");
  console.log(await lireContrat.invoke({ dossier: "ORM-2041" }, { context }));
}
