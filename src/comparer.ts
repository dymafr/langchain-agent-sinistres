// npm run comparer [passages] ["cas"] : les mêmes questions, à quatre architectures.
import { randomUUID } from "node:crypto";
import { accueil } from "./accueil.ts";
import { agent as seul } from "./agent.ts";
import { reseau } from "./artisans.ts";
import { mesurer } from "./compteur.ts";
import { contexteDe } from "./contexte.ts";
import { agent as coordinateur } from "./coordinateur.ts";
import { agent as relais } from "./relais.ts";

const context = await contexteDe("c.dumont");
type Reglages = {
  context: typeof context;
  callbacks: Parameters<Parameters<typeof mesurer>[0]>[0];
  configurable: { thread_id: string };
};

type Faits = Record<string, RegExp>;
type Cas = { nom: string; questions: string[]; faits: Faits };

/** Ce que la dernière réponse doit contenir : des faits, pas un style. */
const CAS: Cas[] = [
  { nom: "simple", questions: ["Quelle est la franchise de Mme Valmont ?"],
    faits: { franchise: /\b150\b/ } },
  { nom: "trois sujets", questions: [`Un flexible a lâché chez Mme Valmont,
à Rochebrune. Le parquet est-il couvert, quelles pièces manquent,
et quel parqueteur peut venir ?`],
    faits: {
      "article 3.1": /\b3\.1\b/, devis: /devis/i,
      artisan: /Parquets du Lierre/, date: /5 janvier/,
      "fin du contrat": /1er septembre/,
    } },
  { nom: "suite", questions: [
    "Quel parqueteur peut venir à Rochebrune ?",
    "Et le 7 janvier, à quelle heure ?",
  ], faits: { heure: /\b14\s?h/ } },
];

type AgentLance = typeof seul | typeof coordinateur | typeof relais;
const parler = (agent: AgentLance) =>
  async (question: string, reglages: Reglages) => {
    const messages = [{ role: "user" as const, content: question }];
    const resultat = await agent.invoke({ messages }, reglages);
    return resultat.messages.at(-1)!.text;
  };
const ARCHITECTURES = {
  "agent seul": parler(seul),
  "agent principal": parler(coordinateur),
  "passage de main": parler(relais),
  "tri et graphe": async (question: string, reglages: Reglages) =>
    (await accueil.invoke({ question }, reglages)).reponse ?? "",
};
type Architecture = keyof typeof ARCHITECTURES;

export function faitsAbsents(reponse: string, faits: Faits) {
  return Object.keys(faits).filter((nom) => !faits[nom]!.test(reponse));
}

async function essayer(nom: Architecture, cas: Cas) {
  const configurable = { thread_id: randomUUID() };
  const mesure = await mesurer(async (callbacks) => {
    let reponse = "";
    for (const question of cas.questions) {
      reponse = await ARCHITECTURES[nom](
        question, { context, callbacks, configurable },
      );
    }
    return reponse;
  });
  return { ...mesure, absents: faitsAbsents(mesure.resultat, cas.faits) };
}

type Essai = Awaited<ReturnType<typeof essayer>>;
type Chiffre = "appels" | "lus" | "secondes" | "dollars";

/** Une ligne du tableau : les faits trouvés, et des moyennes. */
function resumer(essais: Essai[], attendus: number) {
  const n = essais.length;
  const moyenne = (cle: Chiffre, decimales: number) =>
    Number((essais.reduce((total, essai) => total + essai[cle], 0) / n)
      .toFixed(decimales));
  const absents = essais.flatMap((essai) => essai.absents);
  return {
    faits: `${attendus * n - absents.length}/${attendus * n}`,
    appels: moyenne("appels", 1),
    "jetons lus": moyenne("lus", 0),
    secondes: moyenne("secondes", 1),
    dollars: moyenne("dollars", 5),
    absents: [...new Set(absents)].join(", "),
  };
}

if (import.meta.main) {
  const [nombre = "3", choisi] = process.argv.slice(2);
  const passages = Number(nombre);
  const noms = Object.keys(ARCHITECTURES) as Architecture[];
  for (const cas of CAS.filter(({ nom }) => !choisi || nom === choisi)) {
    const resultats = await Promise.all(noms.map(async (nom) => {
      const essais: Essai[] = [];
      for (let i = 0; i < passages; i++) essais.push(await essayer(nom, cas));
      return [nom, essais] as const;
    }));
    const attendus = Object.keys(cas.faits).length;
    console.log(`\nQuestion « ${cas.nom} », passages : ${passages}`);
    console.table(Object.fromEntries(resultats.map(([nom, essais]) =>
      [nom, resumer(essais, attendus)])));
    if (passages > 1) continue;
    for (const [nom, [essai]] of resultats) { // un passage : on lit tout
      console.log(`\n[${nom}] ${essai!.resultat}`);
    }
  }
  await reseau.close();
}
