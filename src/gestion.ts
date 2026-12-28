// npm run gestion : le logiciel de gestion, prévenu par le serveur d'agents.
import { timingSafeEqual } from "node:crypto";
import { readFile } from "node:fs/promises";
import { createServer } from "node:http";
import { json } from "node:stream/consumers";
import type { Thread } from "@langchain/langgraph-sdk";
import { session } from "./fourni/jetons.ts";
import { clientDe } from "./serveur.ts";

const QUART_D_HEURE = 15 * 60 * 1000;
const STATUTS: Record<string, string> = {
  busy: "en cours", idle: "instruit", error: "en erreur",
};
// Le dernier statut connu de chaque dossier, et son heure.
const suivi = new Map<string, { statut: string; le: string }>();

/** Range le statut d'un fil, s'il est plus récent que le nôtre. */
function ranger({ metadata, status, interrupts, updated_at: le }: Thread) {
  const { dossier }: any = metadata;
  const connu = suivi.get(dossier);
  if (connu && connu.le >= le) return; // déjà su
  const [question]: any[] = Object.values(interrupts ?? {}).flat();
  const attente = question?.value.piece
    ? `attend la pièce ${question.value.piece}` : "attend un accord";
  const statut = question ? attente : STATUTS[status]!;
  suivi.set(dossier, { statut, le });
  console.log(`${dossier} : ${statut}`);
}

/** Le message dit quel fil a bougé. Le fil, lui, dit où il en est. */
async function relire({ thread_id: fil, kwargs }: any) {
  const client = clientDe(session.signer(kwargs.context.identifiant));
  ranger(await client.threads.get(fil));
}

/** Relit tous les dossiers : une notification a pu se perdre. */
export async function rattraper() {
  const texte = await readFile("donnees/compagnie/gestionnaires.json", "utf8");
  for (const { identifiant } of JSON.parse(texte)) {
    const { threads } = clientDe(session.signer(identifiant));
    const fils = await threads.search({
      metadata: { graph_id: "instruction" }, limit: 1000,
    });
    fils.forEach(ranger);
  }
}

const adresse = new URL(process.env.GESTION_WEBHOOK ?? "");
const attendue = Buffer.from(adresse.pathname + adresse.search);

export const gestion = createServer(async (demande, reponse) => {
  // Le jeton est dans l'adresse. Sans lui, le message n'est pas lu.
  const recue = Buffer.from(demande.url ?? "");
  const juste = recue.length === attendue.length
    && timingSafeEqual(recue, attendue);
  if (!juste) return reponse.writeHead(401).end();

  const message = await json(demande).catch(() => null);
  reponse.writeHead(message ? 204 : 400).end(); // d'abord répondre
  if (message) await relire(message).catch(signaler);
});

const signaler = (erreur: Error) => console.error("À relire :", erreur.message);

if (import.meta.main) {
  gestion.listen(Number(adresse.port), adresse.hostname);
  console.log(`Logiciel de gestion : ${adresse.origin}`);
  await rattraper().catch(signaler);
  setInterval(() => rattraper().catch(signaler), QUART_D_HEURE);
}
