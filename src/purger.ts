// npm run purger <gestionnaire> [jours] : ses conversations sur le serveur,
// toutes, ou seulement celles sans activité depuis ce nombre de jours.
import { session } from "./fourni/jetons.ts";
import { clientDe } from "./serveur.ts";

const JOUR = 24 * 60 * 60 * 1000;

export async function purger(gestionnaire: string, jours = 0) {
  const client = clientDe(session.signer(gestionnaire));
  const limite = Date.now() - jours * JOUR;
  let effaces = 0;
  while (true) {
    const fils = await client.threads.search({
      sortBy: "updated_at", sortOrder: "asc", limit: 100,
    });
    const anciens = fils.filter((f) => Date.parse(f.updated_at) <= limite);
    for (const fil of anciens) await client.threads.delete(fil.thread_id);
    effaces += anciens.length;
    if (anciens.length < 100) return effaces;
  }
}

if (import.meta.main) {
  const [gestionnaire = "", jours] = process.argv.slice(2);
  const effaces = await purger(gestionnaire, Number(jours ?? 0));
  console.log(`Conversations effacées : ${effaces}`);
}
