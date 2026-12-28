// npm run evaluer : les cas d'évaluation, notés critère par critère.
// npm run evaluer v2 : les mêmes cas, avec une autre version des consignes.
import { createHash, randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import { InMemoryStore } from "@langchain/langgraph";
import { Client } from "langsmith";
import { evaluate } from "langsmith/evaluation";
import { agentAvec } from "./agent.ts";
import { reseau } from "./artisans.ts";
import { action, chemin, outilsAppeles } from "./chemin.ts";
import { VERSION } from "./consignes.ts";
import { contexteDe } from "./contexte.ts";
import { juste } from "./juge.ts";
import { modele } from "./modele.ts";
import { CRITERES, type Attendu } from "./notes.ts";

const version = process.argv[2] ?? VERSION;
const agent = agentAvec(modele, version);

type Entree = { question: string; gestionnaire: string };

// Un cas modifié, et ce n'est plus la même épreuve : le nom change aussi.
const texte = await readFile("donnees/evaluations.json", "utf8");
const empreinte = createHash("sha256").update(texte).digest("hex").slice(0, 8);
const NOM = `agent-sinistres : évaluation ${empreinte}`;

const client = new Client();
if (!(await client.hasDataset({ datasetName: NOM }))) {
  const { id } = await client.createDataset(NOM);
  await client.createExamples(JSON.parse(texte).map((
    { question, gestionnaire, ...attendu }: Entree & Attendu,
  ) => ({
    dataset_id: id,
    inputs: { question, gestionnaire },
    outputs: attendu,
  })));
}

async function repondre({ question, gestionnaire }: Entree) {
  const { messages } = await agent.invoke(
    { messages: [{ role: "user", content: question }] },
    {
      context: await contexteDe(gestionnaire),
      configurable: { thread_id: randomUUID() },
      store: new InMemoryStore(), // aucune préférence retenue
    },
  );
  return {
    reponse: messages.at(-1)!.text,
    outils: outilsAppeles(messages),
  };
}

const { results } = await evaluate(repondre, {
  client,
  data: NOM,
  evaluators: [...CRITERES, juste, chemin, action],
  experimentPrefix: `consignes-${version}`,
  metadata: { consignes: version },
  maxConcurrency: 4, // quatre questions à la fois
});
await reseau.close(); // sinon, le programme ne rend pas la main

// Une question restée sans réponse : l'épreuve ne vaut rien.
const panne = results.find(({ run }) => run.error);
if (panne) throw new Error(panne.run.error);

const notes = results.flatMap(({ example, evaluationResults }) =>
  evaluationResults.results.map((note) => ({
    question: example.inputs.question,
    critere: note.key,
    score: Number(note.score),
    raison: note.comment,
  })));

for (const { question, critere, score, raison } of notes) {
  if (score < 1) console.log(`${critere} : ${raison}\n  ${question}`);
}

const parCritere = Object.groupBy(notes, ({ critere }) => critere);
for (const [critere, lignes = []] of Object.entries(parCritere)) {
  const total = lignes.reduce((somme, { score }) => somme + score, 0);
  const moyenne = (total / lignes.length).toFixed(2);
  console.log(critere.padEnd(10), moyenne, `sur ${lignes.length} cas`);
}
