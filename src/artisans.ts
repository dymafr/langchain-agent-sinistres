// Les outils du réseau d'artisans, lus sur le serveur MCP du partenaire.
import { MCPAdapter } from "@langchain/mcp-adapters";

export const reseau = new MCPAdapter({
  servers: {
    artisans: { url: "http://127.0.0.1:4100/mcp" },
  },
});

/** Un partenaire en panne ne doit pas arrêter l'agent. */
export async function outilsArtisans() {
  try {
    return await reseau.listTools();
  } catch (erreur) {
    console.error(`Réseau d'artisans écarté : ${(erreur as Error).message}`);
    return [];
  }
}
