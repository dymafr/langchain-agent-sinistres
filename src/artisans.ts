// Les outils du réseau d'artisans, au nom du gestionnaire connecté.
import { MCPAdapter, type AuthProvider } from "@langchain/mcp-adapters";
import { createMiddleware } from "langchain";
import { CONTEXTE } from "./contexte.ts";
import { signer } from "./fourni/jetons.ts";

export const reseau = new MCPAdapter({
  servers: {
    artisans: {
      url: process.env.ARTISANS_URL ?? "http://127.0.0.1:4100/mcp",
    },
  },
});

// Un seul fournisseur par gestionnaire : chacun a sa connexion.
const acces = new Map<string, AuthProvider>();

function accesDe(identifiant: string) {
  const connu = acces.get(identifiant);
  if (connu) return connu;
  const nouveau = { token: async () => signer(identifiant) };
  acces.set(identifiant, nouveau);
  return nouveau;
}

/** Un partenaire en panne ne doit pas arrêter l'agent. */
export async function outilsArtisans(identifiant: string) {
  try {
    const authProvider = accesDe(identifiant);
    return await reseau.listTools(["artisans"], { authProvider });
  } catch (erreur) {
    console.error(`Réseau d'artisans écarté : ${(erreur as Error).message}`);
    return [];
  }
}

export const artisans = createMiddleware({
  name: "Artisans",
  contextSchema: CONTEXTE,
  wrapModelCall: async (demande, appeler) => {
    const { identifiant } = demande.runtime.context;
    const tools = [...demande.tools, ...await outilsArtisans(identifiant)];
    return appeler({ ...demande, tools });
  },
  wrapToolCall: async (demande, appeler) => {
    if (demande.tool) return appeler(demande); // un outil de l'agent
    const { identifiant } = demande.runtime.context;
    const outils = await outilsArtisans(identifiant);
    const tool = outils.find((o) => o.name === demande.toolCall.name);
    return appeler({ ...demande, tool });
  },
});
