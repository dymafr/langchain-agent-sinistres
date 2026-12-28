// npm run bord : deux appels en même temps, et de quoi en payer un seul.
import { randomUUID } from "node:crypto";
import { setTimeout as attendre } from "node:timers/promises";
import { ecrire, interroger } from "./base.ts";
import { RESERVE, regler, reserver } from "./plafond.ts";

const PLAFOND = 0.1;
const appeler = () => attendre(500); // le modèle travaille

const depense = async (qui: string) => {
  const [ligne] = await interroger(
    "select depense from consommations where gestionnaire = $1", [qui],
  );
  return Number(ligne?.depense ?? 0);
};

/** Lire le total, appeler, puis écrire. Chacun croit être seul. */
async function naif(qui: string) {
  if (await depense(qui) + RESERVE > PLAFOND) return false;
  await appeler();
  await ecrire(
    `insert into consommations as c (gestionnaire, mois, depense)
     values ($1, current_date, $2) on conflict (gestionnaire, mois)
     do update set depense = c.depense + excluded.depense`, [qui, RESERVE],
  );
  return true;
}

/** Réserver, appeler, puis régler. */
async function reserve(qui: string) {
  const mois = await reserver(qui, PLAFOND);
  if (!mois) return false;
  await appeler();
  await regler(qui, mois, RESERVE, PLAFOND);
  return true;
}

console.log(`Plafond : ${PLAFOND.toFixed(2)} $. Un appel : ${RESERVE} $.\n`);
for (const compteur of [naif, reserve]) {
  const qui = `essai ${randomUUID()}`;
  const passes = await Promise.all([compteur(qui), compteur(qui)]);
  const total = await depense(qui);
  console.log(compteur.name.padEnd(8),
    `${passes.filter(Boolean).length} passé(s), ${total.toFixed(2)} $`,
    total > PLAFOND ? "✖ plafond dépassé" : "✔ plafond tenu");
}
