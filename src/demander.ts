// npm run demander "question" [fichier] : la réponse, les outils, les jetons.
import { randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import { AIMessage } from "langchain";
import { agent } from "./agent.ts";
import { contexteDe } from "./contexte.ts";

const [question = "Quels sont mes dossiers ?", fichier] = process.argv.slice(2);
const document = fichier ? `\n\n${await readFile(fichier, "utf8")}` : "";

const { messages } = await agent.invoke(
  { messages: [{ role: "user", content: question + document }] },
  {
    context: await contexteDe("c.dumont"),
    configurable: { thread_id: randomUUID() },
  },
);

let lus = 0;
for (const message of messages.filter((m) => AIMessage.isInstance(m))) {
  lus += message.usage_metadata?.input_tokens ?? 0;
  for (const { name, args } of message.tool_calls ?? []) {
    console.log("→", name, args);
  }
}
console.log(`\n${messages.at(-1)?.text}\n\n${lus} jetons lus`);
