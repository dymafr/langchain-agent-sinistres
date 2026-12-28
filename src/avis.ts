// npm run avis : les réponses jugées inutiles, avec leur raison.
import { AIMessage } from "langchain";
import { AgentAddress, Client } from "langsmith";
import * as z from "zod";
import { ecrire, interroger } from "./base.ts";
import { clientDe } from "./serveur.ts";
import { masquer } from "./traces.ts";

/** Ce que la console envoie. Ni la question, ni la réponse, ni l'auteur. */
export const AVIS = z.object({
  execution: z.uuid(),
  message: z.string(),
  utile: z.boolean(),
  commentaire: z.string().trim().max(500).default(""),
});
type Avis = z.infer<typeof AVIS>;
type Message = { id: string; type: string; content: any };

/** La réponse jugée, et la question juste avant. */
export function echange(messages: Message[], id: string) {
  const rang = messages.findIndex((m) => m.type === "ai" && m.id === id);
  const question = messages.slice(0, Math.max(rang, 0))
    .findLast((m) => m.type === "human");
  if (!question) return undefined;
  // Le texte seul : une réponse contient aussi des blocs de réflexion.
  return [question, messages[rang]!]
    .map(({ content }) => new AIMessage({ content }).text);
}

/** Range un avis. Le fil est relu sur le serveur, au nom de son auteur. */
export async function garder(
  jeton: string, auteur: string, dossier: string, fil: string, avis: Avis,
) {
  const client = clientDe(jeton); // le fil d'un autre : 404
  await client.runs.get(fil, avis.execution); // elle vient bien de ce fil
  const { values, metadata } = await client.threads.get(fil);
  const lus = echange((values as any).messages ?? [], avis.message);
  if (!lus || metadata!.dossier !== dossier) throw new Error("Réponse inconnue.");
  await ecrire(
    `insert into avis
       (execution, auteur, dossier, question, reponse, utile, commentaire)
     values ($1, $2, $3, $4, $5, $6, $7) on conflict do nothing`,
    [avis.execution, auteur, dossier, ...lus, avis.utile, avis.commentaire],
  );
  // L'avis est rangé. Une panne de LangSmith ne doit pas l'annuler.
  await noterTrace(avis).catch((erreur) => console.error(erreur));
}

/** Le même avis, posé sur la trace de cette réponse. */
async function noterTrace({ execution, utile, commentaire }: Avis) {
  if (process.env.LANGSMITH_TRACING !== "true") return;
  await new Client().createFeedback({
    runId: execution,
    address: new AgentAddress(
      process.env.LANGSMITH_AGENT_ID!,
      process.env.LANGSMITH_AGENT_ENVIRONMENT!,
    ),
    key: "utile",
    score: utile ? 1 : 0,
    comment: masquer({ commentaire }).commentaire,
  });
}

if (import.meta.main) {
  const avis = await interroger(
    `select *, to_char(donne_le, 'DD/MM/YYYY') as jour from avis
     where donne_le > now() - interval '30 days' order by donne_le desc`, [],
  );
  const inutiles = avis.filter(({ utile }) => !utile);
  console.log(`${avis.length} avis en 30 jours, ${inutiles.length} à lire.`);
  for (const a of inutiles) {
    console.log(`\n${a.jour}, ${a.auteur}, ${a.dossier}`);
    console.log(`  Question : ${a.question}`);
    console.log(`  Réponse  : ${a.reponse}`);
    console.log(`  Avis     : ${a.commentaire || "sans commentaire"}`);
  }
}
