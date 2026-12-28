// Les points de reprise, dans PostgreSQL. npm run points : crée leurs tables.
import { createHash } from "node:crypto";
import { PostgresSaver } from "@langchain/langgraph-checkpoint-postgres";
import { Pool } from "pg";

export const base = new Pool({
  connectionString: process.env.BASE_MEMOIRE_URL
    ?? "postgresql://agent_memoire:memoire@127.0.0.1:5432/ormelune",
  connectionTimeoutMillis: 3_000,
  allowExitOnIdle: true,
});
base.on("error", (erreur) => {
  console.error("Base des points :", erreur.message);
});

export const points = new PostgresSaver(base, undefined, {
  schema: "memoire",
});

/** Le nom du fil : la même demande retrouve toujours le sien. */
export function nommerFil(depart: { dossier: string }) {
  const empreinte = createHash("sha256")
    .update(JSON.stringify(depart)).digest("hex").slice(0, 8);
  return `${depart.dossier}/${empreinte}`;
}

if (import.meta.main) {
  await points.setup();
  const { armoire } = await import("./preferences.ts");
  await armoire.setup(); // la mémoire aussi, avant le premier programme
  console.log("Tables des points de reprise : prêtes.");
}
