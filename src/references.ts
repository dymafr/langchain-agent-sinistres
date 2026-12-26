// npm run references : dix questions dont on connaît la réponse.
import { randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import { Client } from "langsmith";
import { evaluate } from "langsmith/evaluation";
import { agent } from "./agent.ts";
import { contexteDe } from "./contexte.ts";

type Entree = { question: string; gestionnaire: string };
type Reference = { attendu: string[]; interdit: string[] };

const NOM = "agent-sinistres : dix questions";
const client = new Client();

// Au premier lancement, les questions deviennent un jeu de données.
if (!(await client.hasDataset({ datasetName: NOM }))) {
  const texte = await readFile("donnees/references.json", "utf8");
  const { id } = await client.createDataset(NOM);
  await client.createExamples(JSON.parse(texte).map((
    { question, gestionnaire, ...reference }: Entree & Reference,
  ) => ({
    dataset_id: id,
    inputs: { question, gestionnaire },
    outputs: reference,
  })));
}

async function repondre({ question, gestionnaire }: Entree) {
  const { messages } = await agent.invoke(
    { messages: [{ role: "user", content: question }] },
    {
      context: await contexteDe(gestionnaire),
      configurable: { thread_id: randomUUID() },
    },
  );
  return { reponse: messages.at(-1)!.text };
}

/** La réponse contient tout ce qu'on attend, et rien d'interdit. */
function juste({ outputs, referenceOutputs }: {
  outputs: Record<string, any>;
  referenceOutputs?: Record<string, any>;
}) {
  const { attendu, interdit } = referenceOutputs as Reference;
  const mots = outputs.reponse.toLowerCase().split(/[^\p{L}\p{N}-]+/u);
  const contient = (mot: string) => mots.includes(mot.toLowerCase());
  const score = attendu.every(contient) && !interdit.some(contient);
  return { key: "juste", score };
}

const { results } = await evaluate(repondre, {
  client,
  data: NOM,
  evaluators: [juste],
  experimentPrefix: "agent-sinistres",
});

let justes = 0;
for (const { run, example, evaluationResults } of results) {
  const ok = Boolean(evaluationResults.results[0]?.score);
  if (ok) justes += 1;
  const { gestionnaire, question } = example.inputs;
  console.log(ok ? "juste" : "FAUX ", gestionnaire, question);
  if (!ok) console.log("      →", run.outputs?.reponse);
}
console.log(`${justes} réponses justes sur ${results.length}`);
