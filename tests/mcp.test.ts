import assert from "node:assert/strict";
import { once } from "node:events";
import { createServer } from "node:http";
import { after, test } from "node:test";
import { Client, StreamableHTTPClientTransport } from "@modelcontextprotocol/client";
import { session } from "../src/fourni/jetons.ts";

process.env.SESSION_SECRET = "secret-des-tests";
process.env.AGENT_SERVER_URL = "http://127.0.0.1:4201";

// Un serveur d'agents factice : il note ce qu'il reçoit, et répond toujours la même chose.
let statut = "idle";
const recues: { adresse: string; corps: any; jeton?: string }[] = [];
const faux = createServer(async (requete, reponse) => {
  let corps = "";
  for await (const morceau of requete) corps += morceau;
  recues.push({ adresse: `${requete.method} ${requete.url}`, corps: corps && JSON.parse(corps), jeton: requete.headers.authorization });
  const messages = [{ type: "ai", content: [{ type: "text", text: "La franchise est de 150 €." }] }];
  reponse.setHeader("content-type", "application/json");
  reponse.end(JSON.stringify(requete.url?.endsWith("/wait") ? { messages } : { thread_id: "fil-1", status: statut }));
}).listen(4201, "127.0.0.1");
await once(faux, "listening");
const { serveurMcp } = await import("../src/mcp.ts");
if (!serveurMcp.listening) await once(serveurMcp, "listening");
after(() => { faux.close(); serveurMcp.close(); });

async function appeler(identifiant: string, args: Record<string, unknown>, repondre: (demande: any) => any = () => ({ action: "cancel" })) {
  recues.length = 0;
  const client = new Client({ name: "test", version: "1.0.0" }, { versionNegotiation: { mode: "auto" }, capabilities: { elicitation: { form: {} } } });
  client.setRequestHandler("elicitation/create", async ({ params }) => repondre(params));
  await client.connect(new StreamableHTTPClientTransport(new URL("http://127.0.0.1:4200/mcp"), { authProvider: { token: async () => session.signer(identifiant) } }));
  const { content } = await client.callTool({ name: "interroger", arguments: args });
  await client.close();
  return (content[0] as { text: string }).text;
}

test("sans jeton valable, le serveur MCP refuse", async () => {
  for (const authorization of ["", "Bearer faux.jeton"]) {
    const { status } = await fetch("http://127.0.0.1:4200/mcp", { method: "POST", headers: { authorization } });
    assert.equal(status, 401);
  }
});

test("la question part sur un fil du dossier, avec le jeton de la personne", async () => {
  assert.equal(await appeler("c.dumont", { question: "Quelle franchise ?", dossier: "ORM-2041" }), "La franchise est de 150 €.");
  const [fil, demande] = recues;
  assert.deepEqual(fil!.corps.metadata, { dossier: "ORM-2041" });
  assert.equal(demande!.corps.input.messages[0].content, "Dossier ORM-2041. Quelle franchise ?");
  assert.equal(session.lire(demande!.jeton!.replace("Bearer ", "")), "c.dumont");
});

test("sans dossier, il demande lequel, parmi ceux de la personne", async () => {
  const vus: string[][] = [];
  const reponses = ["ORM-2063", "ORM-2058"]; // le premier n'est pas à elle : il redemande
  await appeler("c.dumont", { question: "Quelle franchise ?" }, ({ requestedSchema }) => {
    vus.push(requestedSchema.properties.dossier.enum);
    return { action: "accept", content: { dossier: reponses.shift() } };
  });
  assert.deepEqual(vus, [["ORM-2041", "ORM-2058"], ["ORM-2041", "ORM-2058"]]);
  assert.deepEqual(recues[0]!.corps.metadata, { dossier: "ORM-2058" });
});

test("un refus de répondre arrête la demande, sans appeler l'agent", async () => {
  assert.match(await appeler("k.haddad", { question: "Quelle franchise ?" }), /n'a pas choisi/);
  assert.equal(recues.length, 0);
});

test("quand l'agent attend un accord, la réponse le dit", async () => {
  statut = "interrupted";
  assert.match(await appeler("c.dumont", { question: "Demande la facture.", dossier: "ORM-2058" }), /attend votre accord/);
});
