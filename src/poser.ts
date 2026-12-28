// npm run poser "question" [dossier] : l'agent, vu d'un autre logiciel.
import { createInterface } from "node:readline/promises";
import {
  Client, StreamableHTTPClientTransport,
} from "@modelcontextprotocol/client";
import { session } from "./fourni/jetons.ts";

const [question = "Quelles pièces manquent ?", dossier] = process.argv.slice(2);
const identifiant = process.env.UTILISATEUR || "c.dumont";

const client = new Client({ name: "terminal", version: "1.0.0" }, {
  versionNegotiation: { mode: "auto" },
  capabilities: { elicitation: { form: {} } }, // on peut lui poser une question
});

client.setRequestHandler("elicitation/create", async ({ params }) => {
  if (params.mode === "url") return { action: "decline" };
  const { properties } = params.requestedSchema;
  const terminal = createInterface(process.stdin, process.stdout);
  const content: Record<string, string> = {};
  for (const [nom, champ] of Object.entries(properties)) {
    const choix = "enum" in champ ? ` (${champ.enum?.join(", ")})` : "";
    content[nom] = await terminal.question(`${params.message}${choix} `);
  }
  terminal.close();
  if (Object.values(content).some((v) => !v)) return { action: "decline" };
  return { action: "accept", content };
});

await client.connect(new StreamableHTTPClientTransport(
  new URL("http://127.0.0.1:4200/mcp"),
  { authProvider: { token: async () => session.signer(identifiant) } },
));
const { content } = await client.callTool({
  name: "interroger",
  arguments: { question, dossier },
});
for (const bloc of content) if (bloc.type === "text") console.log(bloc.text);
await client.close();
