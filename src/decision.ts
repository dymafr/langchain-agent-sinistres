// npm run decision : une décision, rejouée telle quelle, puis corrigée.
import {
  END, MemorySaver, START, StateGraph, StateSchema,
} from "@langchain/langgraph";
import * as z from "zod";

const ETAT = new StateSchema({
  date: z.string().optional(),
  decision: z.string().optional(),
});
const FIN_DU_CONTRAT = "2026-11-30";

const graphe = new StateGraph(ETAT)
  .addNode("lire", () => {
    console.log("  étape lire");
    return { date: "2026-12-10" }; // mal lue : le sinistre est du 12 octobre
  })
  .addNode("decider", ({ date }) => {
    console.log("  étape decider");
    return { decision: date! <= FIN_DU_CONTRAT ? "Garanti" : "Refus" };
  })
  .addEdge(START, "lire")
  .addEdge("lire", "decider")
  .addEdge("decider", END)
  .compile({ checkpointer: new MemorySaver() }); // en mémoire : un essai

const fil = { configurable: { thread_id: "ORM-2041" } };
/** Tous les points du fil, du plus récent au plus ancien. */
const historique = () => Array.fromAsync(graphe.getStateHistory(fil));

console.log("Première décision");
await graphe.invoke({}, fil);
const premiers = await historique();
for (const { next, values } of premiers) {
  console.log(`  reste : ${next.join() || "rien"}`, values);
}

console.log("Rejouée telle quelle");
const avant = premiers.find(({ next }) => next.includes("decider"))!;
await graphe.invoke(null, avant.config);

console.log("Rejouée avec la bonne date");
const branche = await graphe.updateState(
  avant.config, { date: "2026-10-12" },
);
await graphe.invoke(null, branche);

console.log("Décisions gardées dans le fil");
for (const { next, values } of await historique()) {
  if (next.length === 0) console.log(`  ${values.date} : ${values.decision}`);
}
