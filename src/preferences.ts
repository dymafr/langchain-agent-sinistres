// Les préférences de chaque gestionnaire, d'une conversation à l'autre.
import type { BaseStore } from "@langchain/langgraph";
import { PostgresStore } from "@langchain/langgraph-checkpoint-postgres/store";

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
