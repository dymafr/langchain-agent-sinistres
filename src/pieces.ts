// npm run pieces : le modèle regarde une photo, lit une facture, puis compare les deux.
import { readFile } from "node:fs/promises";
import { extname } from "node:path";
import { HumanMessage } from "langchain";
import { modele } from "./modele.ts";

const TYPES: Record<string, string> = {
  ".jpg": "image/jpeg",
  ".pdf": "application/pdf",
};

/** Une pièce du dossier, dans la forme commune de LangChain. */
async function joindre(nom: string) {
  const mimeType = TYPES[extname(nom)];
  if (!mimeType) throw new Error(`Format non accepté : ${nom}`);
  const type = mimeType === "application/pdf" ? "file" : "image";
  const data = await readFile(`donnees/pieces/${nom}`, "base64");
  return { type, mimeType, data } as const;
}

/** Pose une question sur une ou plusieurs pièces : les pièces d'abord, la question ensuite. */
export async function interroger(noms: string[], question: string) {
  const pieces = await Promise.all(noms.map(joindre));
  const message = new HumanMessage({
    contentBlocks: [...pieces, { type: "text", text: question }],
  });
  return modele.invoke([message]);
}

if (import.meta.main) {
  const essais: [string[], string][] = [
    [["cuisine.jpg"], "Décris les dégâts visibles, en deux phrases, sans mise en forme."],
    [["facture.pdf"], "Donne la date d'intervention, la cause relevée et le total TTC, en une phrase."],
    [["cuisine.jpg", "facture.pdf"], "La facture correspond-elle à la photo ? Deux phrases, sans mise en forme."],
  ];
  for (const [noms, question] of essais) {
    const reponse = await interroger(noms, question);
    console.log(`\n${noms.join(" + ")} : ${reponse.usage_metadata?.input_tokens} jetons lus`);
    console.log(reponse.text);
  }
}
