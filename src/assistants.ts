// npm run assistants : dans Studio, un assistant par gestionnaire.
import { Client } from "@langchain/langgraph-sdk";
import { contexteDe } from "./contexte.ts";

const client = new Client({ apiUrl: "http://localhost:2024" });
const deja = await client.assistants.search({ graphId: "instruction" });

for (const identifiant of ["c.dumont", "k.haddad"]) {
  const context = await contexteDe(identifiant);
  const { nom: name } = context;
  if (deja.some((assistant) => assistant.name === name)) continue;
  await client.assistants.create({ graphId: "instruction", name, context });
  console.log(`Assistant créé : ${name}`);
}
