// npm run controler c.dumont : le serveur en ligne accepte, refuse, travaille.
import { contexteDe } from "./contexte.ts";
import { session } from "./fourni/jetons.ts";
import { clientDe } from "./serveur.ts";

const serveur = process.env.AGENT_SERVER_URL ?? "http://localhost:2024";

/** Une simple recherche : elle ne crée rien, et n'appelle pas le modèle. */
async function essayer(jeton: string) {
  const reponse = await fetch(`${serveur}/threads/search`, {
    method: "POST",
    headers: {
      authorization: `Bearer ${jeton}`, "content-type": "application/json",
    },
    body: JSON.stringify({ limit: 1 }),
    signal: AbortSignal.timeout(90_000), // le temps d'un réveil
  }).catch(() => null);
  if (!reponse) return "pas de réponse";
  return reponse.ok ? "accepté" : `refusé (${reponse.status})`;
}

/** Une vraie exécution, sans modèle : le serveur joint-il les bases ? */
async function sonder(jeton: string, dossier: string) {
  const client = clientDe(jeton);
  const fil = await client.threads.create({ metadata: { dossier } });
  try {
    const etat: any = await client.runs.wait(fil.thread_id, "sante", {
      input: { muettes: [] }, signal: AbortSignal.timeout(90_000),
    });
    return etat.muettes.map((m: string) => `${m} muette`).join(", ")
      || "joignables";
  } finally {
    await client.threads.delete(fil.thread_id);
  }
}

const [gestionnaire = ""] = process.argv.slice(2);
const { dossiers: [dossier] } = await contexteDe(gestionnaire);
const bon = session.signer(gestionnaire);
const acces = await essayer(bon);
const bases = acces === "accepté"
  ? await sonder(bon, dossier).catch(() => "l'essai a échoué")
  : "pas essayées";
const lignes = [
  ["Avec une session", acces, "accepté"],
  ["Sans session", await essayer(""), "refusé (401)"],
  ["Signature fausse", await essayer(`${bon}x`), "refusé (401)"],
  ["Les trois bases", bases, "joignables"],
];
for (const [quoi, obtenu, attendu] of lignes) {
  console.log(obtenu === attendu ? "✓" : "✗", `${quoi} : ${obtenu}`);
}
process.exitCode = lignes.every(([, o, a]) => o === a) ? 0 : 1;
