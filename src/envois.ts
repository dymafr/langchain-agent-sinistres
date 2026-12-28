// Envoyer un rapport à l'assuré : une fois parti, il ne revient pas.
import { appendFile, mkdir, readFile } from "node:fs/promises";
import { AIMessage, type BaseMessage, tool } from "langchain";
import * as z from "zod";
import { verifierAcces, type Execution } from "./contexte.ts";

export const envoyerRapport = tool(
  async ({ dossier, message }, execution: Execution) => {
    verifierAcces(dossier, execution);
    const { messages } = execution.state as { messages: BaseMessage[] };
    const demande = messages.findLast(AIMessage.isInstance);
    if (demande!.tool_calls!.length > 1) { // une correction en cours ?
      return `Rien n'est parti : tu faisais autre chose en même temps.
Vérifie le rapport, puis propose l'envoi seul.`;
    }
    const rapport = await readFile(`rapports/${dossier}.md`, "utf8");
    const envoi = {
      le: new Date().toISOString(), par: execution.context.identifiant,
      dossier, message, rapport,
    };
    // La boîte d'envoi : à remplacer par votre service de courrier.
    await mkdir("journaux", { recursive: true });
    await appendFile("journaux/envois.jsonl", `${JSON.stringify(envoi)}\n`);
    return `Rapport du dossier ${dossier} envoyé à l'assuré.`;
  },
  {
    name: "envoyer_rapport",
    description: `Envoie à l'assuré le rapport déjà écrit d'un dossier.
À utiliser seulement si le gestionnaire le demande.
Il valide chaque envoi. S'il refuse, corrige ce qu'il demande,
puis propose à nouveau l'envoi.
Propose l'envoi seul, une fois le rapport corrigé.`,
    schema: z.object({
      dossier: z.string().describe("Référence du dossier : ORM-0000"),
      message: z.string().describe("Le mot d'accompagnement, court et poli"),
    }),
  },
);
