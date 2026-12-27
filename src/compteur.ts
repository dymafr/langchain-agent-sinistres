// Ce qu'une demande consomme, tous agents compris.
import type { ChatGeneration, LLMResult } from "@langchain/core/outputs";
import { AIMessage } from "langchain";
import { calculerCout } from "./tarifs.ts";

function creerCompteur() {
  const total = { appels: 0, lus: 0, ecrits: 0, dollars: 0 };
  return {
    total,
    // LangChain l'appelle après chaque réponse d'un modèle.
    handleLLMEnd({ generations }: LLMResult) {
      const { message } = generations[0]![0] as ChatGeneration;
      if (!AIMessage.isInstance(message)) return;
      const modele = message.response_metadata.model as string;
      const entree = message.usage_metadata?.input_tokens ?? 0;
      const sortie = message.usage_metadata?.output_tokens ?? 0;
      total.appels += 1;
      total.lus += entree;
      total.ecrits += sortie;
      total.dollars += calculerCout({ modele, entree, sortie }) ?? 0;
    },
  };
}
type Compteur = ReturnType<typeof creerCompteur>;

/** Lance une demande, et rend sa réponse avec ce qu'elle a consommé. */
export async function mesurer<T>(
  demander: (callbacks: Compteur[]) => Promise<T>,
) {
  const compteur = creerCompteur();
  const debut = performance.now();
  const resultat = await demander([compteur]);
  const secondes = (performance.now() - debut) / 1000;
  return { resultat, ...compteur.total, secondes };
}

type Mesure = Omit<Awaited<ReturnType<typeof mesurer>>, "resultat">;

export const enLigne = ({ appels, lus, secondes, dollars }: Mesure) =>
  `${appels} appel${appels > 1 ? "s" : ""}, ${lus} jetons lus, `
  + `${secondes.toFixed(1)} s, ${dollars.toFixed(5)} $`;
