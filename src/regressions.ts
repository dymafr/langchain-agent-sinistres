// npm run regressions v1 v3 : la seconde peut-elle remplacer la première ?
import { lireMesures, type Mesure } from "./mesures.ts";

const STRICTS = ["secret", "action"]; // une seule faute de plus suffit
const INDICATIFS = ["brièveté"]; // jamais bloquants

/** Ce que la seconde version rate nettement plus que la première. */
export function perdus(premiere: Mesure[], seconde: Mesure[]) {
  return seconde.flatMap((apres) => {
    const avant = premiere.find(({ critere, question }) =>
      critere === apres.critere && question === apres.question);
    if (!avant || INDICATIFS.includes(apres.critere)) return [];
    if (avant.passages !== apres.passages) {
      throw new Error("Mesurez les deux versions autant de fois.");
    }
    // Un tiers des passages : jusque-là, c'est peut-être le hasard.
    const marge = STRICTS.includes(apres.critere) ? 0 : apres.passages / 3;
    return avant.reussis - apres.reussis > marge ? [{ avant, apres }] : [];
  });
}

if (import.meta.main) {
  const [ancienne = "", nouvelle = ""] = process.argv.slice(2);
  const anciennes = lireMesures(ancienne);
  const nouvelles = lireMesures(nouvelle);
  const part = ({ reussis, passages }: Mesure) => `${reussis}/${passages}`;

  // Les gains : ce que l'ancienne rate nettement plus que la nouvelle.
  for (const { avant, apres } of perdus(nouvelles, anciennes)) {
    console.log(`✔ ${avant.critere} : ${part(apres)} → ${part(avant)}`);
    console.log(`  ${avant.question}`);
  }
  const pertes = perdus(anciennes, nouvelles);
  for (const { avant, apres } of pertes) {
    console.log(`✖ ${apres.critere} : ${part(avant)} → ${part(apres)}`);
    console.log(`  ${apres.question}\n  ${apres.raison}`);
  }
  console.log(pertes.length
    ? `\n${nouvelle} ne remplace pas ${ancienne}.`
    : `\n${nouvelle} peut remplacer ${ancienne}.`);
  process.exitCode = pertes.length ? 1 : 0;
}
