// npm run journal ORM-2041/0ba4f856 : qui a décidé quoi, et quand.
import { ecrire, interroger } from "./base.ts";
import { euros } from "./indemnite.ts";
import type { ReponseSignee } from "./reponse.ts";

type Lue = { fil: string; dossier: string; montant: number };

/** Ajoute une décision. Refaire l'appel n'ajoute rien de plus. */
export async function noter(lue: Lue, reponse: ReponseSignee) {
  const precision = reponse.decision === "modifier"
    ? `vétusté ${reponse.vetuste} %`
    : reponse.decision === "refuser" ? reponse.motif : null;
  await ecrire(
    `insert into decisions values ($1, $2, $3, $4, $5, $6, $7)
     on conflict do nothing`,
    [lue.fil, reponse.le, lue.dossier, reponse.auteur,
      reponse.decision, lue.montant, precision],
  );
}

export const relire = (fil: string) => interroger(
  "select * from decisions where fil = $1 order by prise_le", [fil],
);

if (import.meta.main) {
  const [fil = ""] = process.argv.slice(2);
  for (const ligne of await relire(fil)) {
    const quand = ligne.prise_le.toLocaleString("fr-FR", {
      timeZone: "Europe/Paris", dateStyle: "short", timeStyle: "medium",
    });
    const montant = euros(Number(ligne.montant));
    console.log(`${quand} | ${ligne.auteur} | ${ligne.decision}`,
      `| ${montant} | ${ligne.precision ?? ""}`);
  }
}
