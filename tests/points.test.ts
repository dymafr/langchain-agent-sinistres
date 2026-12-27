import { randomUUID } from "node:crypto";
import { test } from "node:test";
import assert from "node:assert/strict";
import { END, START, StateGraph, StateSchema } from "@langchain/langgraph";
import * as z from "zod";
import { nommerFil, points } from "../src/points.ts";

const DEPART = { dossier: "ORM-2041", declaration: "Un flexible a lâché." };

test("la même demande retrouve son fil, une autre déclaration non", () => {
  const fil = nommerFil(DEPART);
  assert.match(fil, /^ORM-2041\/[0-9a-f]{8}$/);
  assert.equal(nommerFil({ ...DEPART }), fil);
  const autre = { ...DEPART, declaration: "Un vol." };
  assert.notEqual(nommerFil(autre), fil);
});

/** Deux étapes. À chaque lancement, un graphe neuf : seule la base reste. */
function lancement(faites: string[], panne: boolean) {
  const etat = new StateSchema({ avis: z.string().optional() });
  return new StateGraph(etat)
    .addNode("lire", () => { faites.push("lire"); return {}; })
    .addNode("rediger", () => {
      if (panne) throw new Error("Panne.");
      faites.push("rediger");
      return { avis: "Garanti." };
    })
    .addEdge(START, "lire")
    .addEdge("lire", "rediger")
    .addEdge("rediger", END)
    .compile({ checkpointer: points });
}

test("un dossier arrêté reprend dans un autre lancement", async () => {
  await points.setup();
  const configurable = { thread_id: `essai/${randomUUID()}` };
  const faites: string[] = [];
  await assert.rejects(lancement(faites, true).invoke({}, { configurable }));

  const relance = lancement(faites, false);
  assert.deepEqual((await relance.getState({ configurable })).next, ["rediger"]);
  await relance.invoke(null, { configurable });
  assert.deepEqual(faites, ["lire", "rediger"]); // lire : une seule fois

  await points.deleteThread(configurable.thread_id);
  assert.deepEqual((await relance.getState({ configurable })).values, {});
});
