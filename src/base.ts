// La base des contrats. L'agent s'y connecte avec un rôle qui ne sait que lire.
import { Pool } from "pg";

const ADRESSE = process.env.BASE_URL
  ?? "postgresql://agent_lecture:lecture@127.0.0.1:5432/ormelune";

const base = new Pool({
  connectionString: ADRESSE,
  connectionTimeoutMillis: 3_000,
  statement_timeout: 5_000,
  allowExitOnIdle: true,
});

base.on("error", (erreur) => {
  console.error("Base des contrats :", erreur.message);
});

const PANNE = `La base des contrats ne répond pas.
Ne réessaie pas : dis que l'information est indisponible
pour le moment, sans détail technique.`;

export async function interroger(sql: string, valeurs: unknown[]) {
  try {
    const { rows } = await base.query(sql, valeurs);
    return rows;
  } catch (erreur) {
    console.error("Base des contrats :", erreur);
    throw new Error(PANNE);
  }
}
