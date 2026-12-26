// À chaque gestionnaire ses conversations, et le droit de tout effacer.
import { MemorySaver, type BaseStore } from "@langchain/langgraph";
import { oublierPreferences } from "./preferences.ts";

export const sauvegarde = new MemorySaver();

const registre = (gestionnaire: string) =>
  ["conversations", gestionnaire.replaceAll(".", "-")];

/** Le nom complet du fil : personne n'ouvre celui d'un autre. */
export async function ouvrir(
  store: BaseStore, gestionnaire: string, conversation: string,
) {
  const fil = `${gestionnaire}/${conversation}`;
  await store.put(registre(gestionnaire), fil, {});
  return fil;
}

/** Efface les conversations et les préférences d'un gestionnaire. */
export async function effacerTout(store: BaseStore, gestionnaire: string) {
  const preferences = await oublierPreferences(store, gestionnaire);
  const fils = await store.search(registre(gestionnaire), { limit: 1000 });
  for (const { key: fil } of fils) {
    await sauvegarde.deleteThread(fil);
    await store.delete(registre(gestionnaire), fil);
  }
  return { preferences, conversations: fils.length };
}
