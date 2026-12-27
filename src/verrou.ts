// Un seul programme à la fois pour un même fil.
import { base } from "./points.ts";

/** Réserve le fil, ou rend null s'il est déjà pris. Rend de quoi le libérer. */
export async function reserver(fil: string) {
  const connexion = await base.connect();
  connexion.on("error", () => {}); // coupée : PostgreSQL a déjà tout libéré
  const { rows } = await connexion.query(
    "select pg_try_advisory_lock(hashtextextended($1, 0)) as reserve", [fil],
  );
  const liberer = () => connexion.release(true); // fermer suffit à libérer
  if (rows[0].reserve) return liberer;
  liberer();
  return null;
}
