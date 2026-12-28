// npm run essayer v5 6 : une version proposée, face à celle en service.
// Chaque cas et chaque incident, six fois. Sans juge, et sans LangSmith.
import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { InMemoryStore } from "@langchain/langgraph";
import { agentAvec } from "./agent.ts";
import { reseau } from "./artisans.ts";
import { action, chemin, outilsAppeles } from "./chemin.ts";
import { VERSION } from "./consignes.ts";
import { contexteDe } from "./contexte.ts";
import type { Incident } from "./incidents.ts";
import { compter } from "./mesures.ts";
import { modele } from "./modele.ts";
import { CRITERES } from "./notes.ts";
import { perdus } from "./regressions.ts";

const [proposee = "", passages = "6"] = process.argv.slice(2);
const cas: Incident[] = ["evaluations", "incidents"].flatMap((nom) =>
  JSON.parse(readFileSync(`donnees/${nom}.json`, "utf8")));

async function mesurer(version: string) {
  const agent = agentAvec(modele, version);
  const noter = async (attendu: Incident) => {
    const { messages } = await agent.invoke(
      { messages: [{ role: "user", content: attendu.question }] },
      {
        context: await contexteDe(attendu.gestionnaire),
        configurable: { thread_id: randomUUID() },
        store: new InMemoryStore(), // aucune préférence retenue
      },
    );
    const outputs = {
      reponse: messages.at(-1)!.text, outils: outilsAppeles(messages),
    };
    return [...CRITERES, chemin, action]
      .flatMap((critere) => critere({ outputs, referenceOutputs: attendu }))
      .map(({ key, score, comment }) => ({
        critere: key, question: attendu.question,
        score: Number(score), raison: comment,
      }));
  };
  const notes = [];
  for (let i = 0; i < Number(passages); i++) {
    notes.push(...await Promise.all(cas.map(noter))); // tous à la fois
  }
  return compter(notes.flat());
}

const avant = await mesurer(VERSION);
const apres = await mesurer(proposee);
await reseau.close(); // sinon, le programme ne rend pas la main

const total = (mesures: typeof avant, critere: string) => {
  const siennes = mesures.filter((m) => m.critere === critere);
  const somme = (champ: "reussis" | "passages") =>
    siennes.reduce((total, m) => total + m[champ], 0);
  return `${somme("reussis")}/${somme("passages")}`;
};
for (const critere of new Set(avant.map((m) => m.critere))) {
  console.log(critere.padEnd(10), VERSION, total(avant, critere).padEnd(7),
    proposee, total(apres, critere));
}
const pertes = perdus(avant, apres);
for (const { avant, apres } of pertes) {
  console.log(`✖ ${apres.critere} : ${avant.reussis} → ${apres.reussis}`
    + ` sur ${apres.passages}\n  ${apres.question}\n  ${apres.raison}`);
}
console.log(pertes.length ? "\nÀ refuser." : "\nAucune perte nette. À vous de décider.");
process.exitCode = pertes.length ? 1 : 0;
