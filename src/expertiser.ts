// npm run expertiser : confie un dossier à l'expert, et montre son travail.
import { readFile } from "node:fs/promises";
import { AIMessage } from "langchain";
import { contexteDe } from "./contexte.ts";
import { expert } from "./expert.ts";

const dossier = "ORM-2041";
const texte = await readFile("donnees/declarations.json", "utf8");
const { gestionnaire, date, declaration } = JSON.parse(texte)[dossier];

const mission = `Dossier ${dossier}, sinistre du ${date}.
Déclaration : « ${declaration} »
Ce sinistre est-il garanti ? Écris une note de dix lignes au plus,
dans le fichier /note.md. Puis donne ta conclusion, en une phrase.`;

const { messages, files } = await expert.invoke(
  { messages: [{ role: "user", content: mission }] },
  { context: await contexteDe(gestionnaire) },
);

for (const message of messages) {
  if (!AIMessage.isInstance(message)) continue;
  for (const { name, args } of message.tool_calls ?? []) {
    console.log(`→ ${name}`, Object.values(args)[0]);
  }
  if (message.text) console.log(message.text);
}
for (const [chemin, fichier] of Object.entries(files ?? {})) {
  console.log(`\n${chemin}\n${fichier.content}`);
}
