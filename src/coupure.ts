// npm run coupure salon : coupe le programme juste après l'appel du salon.
// npm run coupure : reprend, et compte les appels payés.
import { appendFileSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { setTimeout as attendre } from "node:timers/promises";
import {
  END, START, StateGraph, StateSchema, task,
} from "@langchain/langgraph";
import * as z from "zod";
import { points } from "./points.ts";

const [coupe] = process.argv.slice(2);
const PIECES = ["cuisine", "salon", "bureau"];
const FACTURES = join(tmpdir(), "factures.log"); // une ligne par appel

/** Un faux service payant. Il répond, facture, et le programme s'arrête. */
async function chiffrer(piece: string) {
  await attendre(300);
  appendFileSync(FACTURES, `${piece}\n`);
  if (piece === coupe) process.exit();
  return `${piece} : devis reçu`;
}
const chiffrerUneFois = task("chiffrer", chiffrer);

const estimer = async () => {
  const devis: string[] = [];
  for (const piece of PIECES) devis.push(await chiffrerUneFois(piece));
  return { devis };
};

const graphe = new StateGraph(new StateSchema({
  devis: z.array(z.string()).optional(),
}))
  .addNode("estimer", estimer)
  .addEdge(START, "estimer")
  .addEdge("estimer", END)
  .compile({ checkpointer: points });

const config = {
  configurable: { thread_id: "essai/coupure" },
  durability: "sync" as const,
};
const { next } = await graphe.getState(config);
const { devis } = await graphe.invoke(next.length ? null : {}, config);

const appels = readFileSync(FACTURES, "utf8").trim().split("\n");
console.log(devis);
console.log(`Appels payés : ${appels.length}, pour ${PIECES.length} pièces.`);
console.log(appels);
rmSync(FACTURES);
await points.deleteThread("essai/coupure"); // le prochain essai part de zéro
