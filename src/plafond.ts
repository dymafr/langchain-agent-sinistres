// Un plafond en dollars, par gestionnaire et par mois. npm run plafonds
import { readFile } from "node:fs/promises";
import { AIMessage, createMiddleware } from "langchain";
import { ecrire, interroger } from "./base.ts";
import { CONTEXTE } from "./contexte.ts";
import { calculerCout } from "./tarifs.ts";

export const PLAFOND = Number(process.env.PLAFOND_MENSUEL || 2);
const ALERTE = 0.8; // à 80 %, quelqu'un est prévenu
// Le pire appel prévu, au tarif du modèle de repli : 0,06 $.
export const RESERVE = calculerCout({
  modele: "claude-sonnet-5-6", entree: 20_000, sortie: 2_000,
})!;
const MOIS = "date_trunc('month', now() at time zone 'Europe/Paris')::date";

/** Réserve un appel, et rend son mois. Rien : le plafond est atteint. */
export async function reserver(qui: string, plafond = PLAFOND) {
  // Vérifier et écrire en une requête : deux appels ne passent pas ensemble.
  const [ligne] = await ecrire(
    `insert into consommations as c (gestionnaire, mois, reserve)
     select $1, ${MOIS}, $2::numeric where $2::numeric <= $3::numeric
     on conflict (gestionnaire, mois) do update
       set reserve = c.reserve + excluded.reserve
       where c.depense + c.reserve + excluded.reserve <= $3::numeric
     returning to_char(mois, 'YYYY-MM-DD') as mois`,
    [qui, RESERVE, plafond],
  );
  return ligne?.mois as string | undefined;
}

/** Remplace la réserve par le vrai coût. Vrai : l'alerte vient d'être franchie. */
export async function regler(
  qui: string, mois: string, cout: number, plafond = PLAFOND,
) {
  const [ligne] = await ecrire(
    `update consommations
     set reserve = reserve - $3::numeric, depense = depense + $4::numeric
     where gestionnaire = $1 and mois = $2
     returning depense >= $5::numeric
       and depense - $4::numeric < $5::numeric as franchie`,
    [qui, mois, RESERVE, cout, plafond * ALERTE],
  );
  return ligne!.franchie as boolean;
}

const REFUS = `Votre plafond du mois est atteint : je n'ai pas répondu.
Demandez à votre responsable de l'augmenter, ou continuez à la main.
Il repart à zéro le premier jour du mois.`;

function coutDe(reponse: unknown) {
  if (!AIMessage.isInstance(reponse)) return 0;
  const { usage_metadata: usage, response_metadata: { model } } = reponse;
  if (!usage || !model) return 0; // un faux modèle, dans les tests
  const cout = calculerCout({
    modele: String(model),
    entree: usage.input_tokens, sortie: usage.output_tokens,
  });
  return cout ?? RESERVE; // tarif inconnu : le prix fort
}

/** À placer en dernier : au plus près du modèle, il compte aussi le modèle de repli. */
export const plafondMensuel = (plafond = PLAFOND) => createMiddleware({
  name: "PlafondMensuel",
  contextSchema: CONTEXTE,
  wrapModelCall: async (demande, appeler) => {
    const { identifiant, nom } = demande.runtime.context;
    const mois = await reserver(identifiant, plafond);
    if (!mois) return new AIMessage(REFUS);
    let cout = 0; // un appel en échec ne coûte rien
    try {
      const reponse = await appeler(demande);
      cout = coutDe(reponse);
      return reponse;
    } finally {
      // La réponse est payée : une panne de la base ne doit pas la perdre.
      const franchie = await regler(identifiant, mois, cout, plafond)
        .catch(() => false);
      if (franchie) console.warn(`${nom} dépasse 80 % de son plafond.`);
    }
  },
});

if (import.meta.main) {
  const texte = await readFile("donnees/compagnie/gestionnaires.json", "utf8");
  const lignes = await interroger(
    `select * from consommations where mois = ${MOIS}`, [],
  );
  for (const { identifiant, nom } of JSON.parse(texte)) {
    const ligne = lignes.find((l) => l.gestionnaire === identifiant);
    const depense = Number(ligne?.depense ?? 0);
    const part = Math.round(100 * depense / PLAFOND);
    console.log(`${nom.padEnd(15)} ${depense.toFixed(4)} $ sur ${PLAFOND} $`
      + `, ${part} %${part >= 100 * ALERTE ? ", à prévenir" : ""}`);
    if (part >= 100 * ALERTE) process.exitCode = 1;
  }
}
