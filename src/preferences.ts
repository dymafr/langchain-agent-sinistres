// Les préférences de chaque gestionnaire, d'une conversation à l'autre.
import { getStore, type BaseStore } from "@langchain/langgraph";
import { PostgresStore } from "@langchain/langgraph-checkpoint-postgres/store";
import { tool } from "langchain";
import * as z from "zod";
import type { Execution } from "./contexte.ts";

export const armoire = new PostgresStore({
  connectionOptions: {
    connectionString: process.env.BASE_MEMOIRE_URL
      ?? "postgresql://agent_memoire:memoire@127.0.0.1:5432/ormelune",
    allowExitOnIdle: true,
  },
  schema: "memoire",
});

// Un tiroir par gestionnaire. Un point y est interdit : c.dumont, c-dumont.
const tiroir = (gestionnaire: string) =>
  ["preferences", gestionnaire.replaceAll(".", "-")];

export async function retenir(
  store: BaseStore, gestionnaire: string, sujet: string, texte: string,
) {
  await store.put(tiroir(gestionnaire), sujet, { texte });
}

/** Ce que l'agent lit avant de répondre. Tiroir vide : rien. */
export async function preferencesDe(store: BaseStore, gestionnaire: string) {
  const trouvees = await store.search(tiroir(gestionnaire));
  if (trouvees.length === 0) return "";
  const lignes = trouvees.map(({ value }) => `- ${value.texte}`);
  return `\n\n# Préférences du gestionnaire\n${lignes.join("\n")}`;
}

export async function oublierPreferences(store: BaseStore, gestionnaire: string) {
  const trouvees = await store.search(tiroir(gestionnaire));
  for (const { key } of trouvees) await store.delete(tiroir(gestionnaire), key);
  return trouvees.length;
}

const SUJETS = ["ordre", "longueur", "ton", "vocabulaire"] as const;
const D_UN_DOSSIER = /ORM-\d+|FC-\d+|\d\s*(€|euros)/i;

export const retenirPreference = tool(
  async ({ sujet, texte }, { context }: Execution) => {
    if (D_UN_DOSSIER.test(texte)) {
      return "Refusé : un fait du dossier se lit dans la base, il ne se retient pas.";
    }
    await retenir(getStore()!, context.identifiant, sujet, texte);
    return `Retenu (${sujet}) : ${texte}`;
  },
  {
    name: "retenir_preference",
    description: `Retient comment ce gestionnaire veut tes réponses, pour toujours.
À utiliser s'il le demande pour la suite : « toujours », « désormais ».
Jamais pour une seule réponse, ni pour un fait d'un dossier.
Une nouvelle préférence remplace l'ancienne sur le même sujet.`,
    schema: z.object({
      sujet: z.enum(SUJETS),
      texte: z.string().max(120).describe("Une consigne courte, à l'impératif"),
    }),
  },
);
