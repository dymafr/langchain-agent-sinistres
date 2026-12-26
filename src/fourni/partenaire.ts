// Le serveur MCP du réseau d'artisans, tel qu'un partenaire l'expose.
// npm run partenaire
// Avec ARTISANS_SECRET, il exige un jeton. Sans lui, tout le monde entre.
import { readFile } from "node:fs/promises";
import { createServer, type IncomingMessage } from "node:http";
import { toNodeHandler } from "@modelcontextprotocol/node";
import {
  createMcpHandler, McpServer, type AuthInfo,
} from "@modelcontextprotocol/server";
import * as z from "zod";
import { lireJeton } from "./jetons.ts";

type Artisan = {
  nom: string; metier: string; communes: string[]; creneaux: string[];
};
type RendezVous = {
  gestionnaire: string; dossier: string; artisan: string; le: string;
};
const lire = async (nom: string) =>
  JSON.parse(await readFile(`donnees/${nom}.json`, "utf8"));
const artisans: Artisan[] = await lire("artisans");
const rendezVous: RendezVous[] = await lire("rendez-vous");

const texte = (valeur: unknown) => ({
  content: [{ type: "text" as const, text: JSON.stringify(valeur) }],
});

function serveur({ authInfo }: { authInfo?: AuthInfo }) {
  const mcp = new McpServer({ name: "reseau-artisans", version: "1.0.0" });
  mcp.registerTool("trouver", {
    description: `Les artisans agréés d'un métier, dans une commune,
avec leurs prochains créneaux libres.`,
    inputSchema: z.object({
      metier: z.enum(["parqueteur", "plombier", "vitrier"]),
      commune: z.string().describe("Le lieu du sinistre"),
    }),
    annotations: { readOnlyHint: true },
  }, ({ metier, commune }) => texte(artisans.filter((a) =>
    a.metier === metier && a.communes.includes(commune))));

  if (!authInfo) return mcp; // personne n'est identifié
  mcp.registerTool("mes_rendez_vous", {
    description: "Les rendez-vous d'artisan du gestionnaire connecté.",
    inputSchema: z.object({}),
    annotations: { readOnlyHint: true },
  }, () => texte(rendezVous.filter((r) =>
    r.gestionnaire === authInfo.clientId)));
  return mcp;
}

const repondre = toNodeHandler(createMcpHandler(serveur));

export const partenaire = createServer((demande, reponse) => {
  if (!process.env.ARTISANS_SECRET) return repondre(demande, reponse);
  const [, jeton = ""] = demande.headers.authorization?.split(" ") ?? [];
  const clientId = lireJeton(jeton);
  if (!clientId) {
    reponse.writeHead(401, { "WWW-Authenticate": "Bearer" }).end();
    return;
  }
  const auth: AuthInfo = { token: jeton, clientId, scopes: [] };
  repondre(Object.assign(demande, { auth }) as IncomingMessage, reponse);
}).listen(4100, "127.0.0.1", () => {
  console.log("Réseau d'artisans : http://127.0.0.1:4100/mcp");
});
