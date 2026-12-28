// npm run deposer [ORM-2041 …] : confie des dossiers au serveur, sans attendre.
import { readFile } from "node:fs/promises";
import { v5 } from "@langchain/core/utils/uuid";
import { session } from "./fourni/jetons.ts";
import { nommerFil } from "./points.ts";
import { clientDe } from "./serveur.ts";

const ESPACE = "6f1d2c5e-8a4b-5c3d-9e7f-0a1b2c3d4e5f"; // tiré une fois, gardé

export async function deposer(dossier: string, declaration: any) {
  const { gestionnaire, ...reste } = declaration;
  const client = clientDe(session.signer(gestionnaire));
  const depart = { dossier, ...reste };
  // La même déclaration donne toujours le même fil.
  const fil = v5(nommerFil(depart), ESPACE);
  const { status, values } = await client.threads.create({
    threadId: fil, ifExists: "do_nothing", metadata: { dossier },
  });
  const enErreur = status === "error";
  const neuf = status === "idle" && !values;
  if (!neuf && !enErreur) return "déjà déposé";
  await client.runs.create(fil, "instruction", {
    input: enErreur ? null : depart, // null : reprendre au dernier point
    config: { recursion_limit: 12 },
    multitaskStrategy: "reject", // jamais deux à la fois sur ce fil
    webhook: process.env.GESTION_WEBHOOK, // à prévenir quand elle finit
  });
  return enErreur ? "repris" : "déposé";
}

if (import.meta.main) {
  const choisis = process.argv.slice(2);
  const texte = await readFile("donnees/declarations.json", "utf8");
  for (const [dossier, declaration] of Object.entries(JSON.parse(texte))) {
    if (choisis.length > 0 && !choisis.includes(dossier)) continue;
    console.log(`${dossier} : ${await deposer(dossier, declaration)}`);
  }
}
