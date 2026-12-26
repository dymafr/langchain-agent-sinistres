// La base des contrats. Chaque connexion a son rôle, et chaque rôle a ses droits.
import { Pool } from "pg";

const PANNE = `La base des contrats ne répond pas.
Ne réessaie pas : dis que l'information est indisponible
pour le moment, sans détail technique.`;

export class PanneBase extends Error {
  constructor() { super(PANNE); }
}

function connecter(adresse: string) {
  const base = new Pool({
    connectionString: adresse,
    connectionTimeoutMillis: 3_000,
    statement_timeout: 5_000,
    allowExitOnIdle: true,
  });
  base.on("error", (erreur) => {
    console.error("Base des contrats :", erreur.message);
  });

  return async (sql: string, valeurs: unknown[]) => {
    try {
      const { rows } = await base.query(sql, valeurs);
      return rows;
    } catch (erreur) {
      console.error("Base des contrats :", erreur);
      throw new PanneBase();
    }
  };
}

// Lit les contrats et les dossiers, sans rien pouvoir changer.
export const interroger = connecter(process.env.BASE_URL
  ?? "postgresql://agent_lecture:lecture@127.0.0.1:5432/ormelune");

// Ajoute des demandes de pièces, sans les modifier ni les supprimer.
export const ecrire = connecter(process.env.BASE_ECRITURE_URL
  ?? "postgresql://agent_ecriture:ecriture@127.0.0.1:5432/ormelune");
