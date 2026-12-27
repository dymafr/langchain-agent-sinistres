import { randomUUID } from "node:crypto";
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  END, START, StateGraph, StateSchema, task,
} from "@langchain/langgraph";
import { points } from "../src/points.ts";
import { reserver } from "../src/verrou.ts";

test("une étape reprise ne refait pas ses appels terminés", async () => {
  await points.setup();
  const appels: string[] = [];
  let panne = true;
  const chiffrer = task("chiffrer", async (piece: string) => {
    if (piece === "salon" && panne) throw new Error("Panne.");
    appels.push(piece);
    return piece;
  });
  const graphe = new StateGraph(new StateSchema({}))
    .addNode("estimer", async () => {
      for (const piece of ["cuisine", "salon"]) await chiffrer(piece);
      return {};
    })
    .addEdge(START, "estimer")
    .addEdge("estimer", END)
    .compile({ checkpointer: points });
  const config = {
    configurable: { thread_id: `essai/${randomUUID()}` },
    durability: "sync" as const,
  };
  await assert.rejects(graphe.invoke({}, config));
  panne = false;
  await graphe.invoke(null, config);
  await points.deleteThread(config.configurable.thread_id);
  assert.deepEqual(appels, ["cuisine", "salon"]); // la cuisine, une fois
});

test("un fil réservé ne se prend pas deux fois", { timeout: 10_000 }, async () => {
  const fil = `essai/${randomUUID()}`;
  const liberer = await reserver(fil);
  assert.ok(liberer);
  assert.equal(await reserver(fil), null);
  liberer();
  // PostgreSQL rend le fil dès qu'il voit la connexion fermée.
  let encore = null;
  while (!encore) encore = await reserver(fil);
  encore();
});
