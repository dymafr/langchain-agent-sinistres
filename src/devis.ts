// Demander un devis à l'agent du vitrier.
import { createInterface } from "node:readline/promises";
import { tool } from "langchain";
import * as z from "zod";
import { interroger } from "./base.ts";
import { verifierAcces, type Execution } from "./contexte.ts";
import { ecrireAuReparateur, joindre } from "./reparateur.ts";

/** Le nom de l'assuré ne sort pas : le vitrier n'en a pas besoin. */
async function verifierMessage(message: string, dossier: string) {
  const [contrat] = await interroger(
    `select c.assure from dossiers d
     join contrats c on c.numero = d.contrat where d.reference = $1`,
    [dossier],
  );
  const nom = String(contrat?.assure).split(" ").at(-1)!;
  if (!message.toLowerCase().includes(nom.toLowerCase())) return;
  throw new Error("Message non envoyé : retire le nom de l'assuré.");
}

export const demanderDevis = tool(
  async ({ dossier, message, tache }, execution: Execution) => {
    verifierAcces(dossier, execution);
    await verifierMessage(message, dossier);
    const { identifiant } = execution.context;
    const recu = await ecrireAuReparateur(message, identifiant, tache);

    if (recu.etat === "TASK_STATE_COMPLETED") return { devis: recu.texte };
    if (recu.etat === "TASK_STATE_INPUT_REQUIRED") {
      return { question: recu.texte, tache: recu.tache };
    }
    throw new Error(`Pas de devis : la demande est ${recu.etat}.`);
  },
  {
    name: "demander_devis",
    description: `Demande un devis à l'agent de la Vitrerie Marlin.
S'il pose une question, cherche la réponse dans le dossier.
Si elle n'y est pas, demande-la au gestionnaire, sans la deviner.
Puis rappelle cet outil avec la même tache.`,
    schema: z.object({
      dossier: z.string().describe("Référence du dossier : ORM-0000"),
      message: z.string().describe("La demande, sans nom ni adresse"),
      tache: z.string().optional()
        .describe("Celle rendue avec la question. Absente au début."),
    }),
  },
);

// npm run devis "demande" : le même échange, sans notre agent.
if (import.meta.main) {
  const carte = await (await joindre()).getAgentCard();
  console.log(`${carte.name} : ${carte.description}\n`);

  const terminal = createInterface(process.stdin, process.stdout);
  let recu = await ecrireAuReparateur(process.argv[2] ?? "", "c.dumont");
  while (recu.etat === "TASK_STATE_INPUT_REQUIRED") {
    console.log(`${recu.etat}\n${recu.texte}`);
    const reponse = await terminal.question("> ");
    recu = await ecrireAuReparateur(reponse, "c.dumont", recu.tache);
  }
  console.log(`${recu.etat}\n${recu.texte}`);
  terminal.close();
}
