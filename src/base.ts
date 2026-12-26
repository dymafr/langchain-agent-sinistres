// La base des contrats. L'agent s'y connecte avec un rôle qui ne sait que lire.
import { Pool } from "pg";

const ADRESSE = process.env.BASE_URL
  ?? "postgresql://agent_lecture:lecture@127.0.0.1:5432/ormelune";

const base = new Pool({
  connectionString: ADRESSE,
  statement_timeout: 5_000,
  allowExitOnIdle: true,
});

export async function interroger(sql: string, valeurs: unknown[]) {
  const { rows } = await base.query(sql, valeurs);
  return rows;
}
