// npm run mcp : l'agent sinistres, exposé à d'autres assistants par MCP.
import { createServer, type IncomingMessage } from "node:http";
import { toNodeHandler } from "@modelcontextprotocol/node";
import {
  acceptedContent, createMcpHandler, inputRequired, inputResponse, McpServer,
  type AuthInfo,
} from "@modelcontextprotocol/server";
import * as z from "zod";
import { contexteDe } from "./contexte.ts";
import { session } from "./fourni/jetons.ts";
import { clientDe, interroger } from "./serveur.ts";

const texte = (text: string) => ({
  content: [{ type: "text" as const, text }],
});

function creerServeur({ authInfo }: { authInfo?: AuthInfo }) {
  const { token, clientId } = authInfo!; // vérifié plus bas
  const mcp = new McpServer({ name: "agent-sinistres", version: "1.0.0" });

  mcp.registerTool("interroger", {
    description: `Pose une question à l'agent sinistres d'Ormelune :
contrat, garantie, franchise, pièces, courriers, délais d'un dossier.`,
    inputSchema: z.object({
      question: z.string(),
      dossier: z.string().optional()
        .describe("ORM-0000. Absent si l'utilisateur ne l'a pas donné."),
    }),
  }, async ({ question, dossier }, { mcpReq }) => {
    if (!dossier) {
      const { dossiers } = await contexteDe(clientId);
      const CHOIX = z.object({ dossier: z.enum(dossiers) });
      const recu = mcpReq.inputResponses; // vide au premier appel

      const reponse = inputResponse(recu, "choix");
      if (reponse.kind === "elicit" && reponse.action !== "accept") {
        return texte("L'utilisateur n'a pas choisi de dossier.");
      }
      const choix = acceptedContent(recu, "choix", CHOIX);
      if (!choix) { // pas encore de réponse, ou un dossier inconnu
        return inputRequired({
          inputRequests: {
            choix: inputRequired.elicit({
              message: "Sur quel dossier ?",
              requestedSchema: CHOIX,
            }),
          },
        });
      }
      dossier = choix.dossier;
    }
    return texte(await interroger(clientDe(token), dossier, question));
  });
  return mcp;
}

const repondre = toNodeHandler(createMcpHandler(creerServeur));

export const serveurMcp = createServer((demande, reponse) => {
  const jeton = demande.headers.authorization?.replace("Bearer ", "") ?? "";
  const clientId = session.lire(jeton);
  if (!clientId) {
    reponse.writeHead(401, { "WWW-Authenticate": "Bearer" }).end();
    return;
  }
  const auth: AuthInfo = { token: jeton, clientId, scopes: [] };
  repondre(Object.assign(demande, { auth }) as IncomingMessage, reponse);
}).listen(4200, "127.0.0.1", () => {
  console.log("Agent sinistres : http://127.0.0.1:4200/mcp");
});
