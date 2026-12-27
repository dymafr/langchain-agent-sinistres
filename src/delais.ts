// npm run delais : trois photos, et un faux service qui répond mal.
import { setTimeout as attendre } from "node:timers/promises";
import {
  Command, END, ReducedValue, Send, START, StateGraph, StateSchema,
  type LangGraphRunnableConfig, type NodeError,
} from "@langchain/langgraph";
import * as z from "zod";

const depart = performance.now();
const noter = (texte: string) => {
  const temps = ((performance.now() - depart) / 1000).toFixed(1);
  console.log(`${temps} s | ${texte}`);
};
type Piece = { piece: string };

/** La cuisine répond, le salon échoue une fois, le bureau traîne. */
const analyser = async (
  { piece }: Piece, { executionInfo, signal }: LangGraphRunnableConfig,
) => {
  const essai = executionInfo!.nodeAttempt;
  noter(`${piece}, essai ${essai}`);
  if (piece === "salon" && essai === 1) throw new Error("Service saturé");
  if (piece === "bureau") {
    await attendre(4_000, null, { signal });
    noter("bureau, fin du travail");
  }
  return { constats: [`${piece} : analysée`] };
};

const signaler = ({ piece }: Piece, { error }: NodeError) => {
  noter(`${piece}, secours après ${error.name}`);
  return new Command({
    update: { constats: [`${piece} : à regarder par une personne`] },
    goto: "conclure", // sans cette ligne, le dossier peut s'arrêter là
  });
};

const ETAT = new StateSchema({
  constats: new ReducedValue(z.array(z.string()).default(() => []), {
    reducer: (constats, ajout) => [...constats, ...ajout],
  }),
});
const envoyer = () => ["cuisine", "salon", "bureau"].map(
  (piece) => new Send("analyser", { piece }),
);

const graphe = new StateGraph(ETAT)
  .addNode("analyser", analyser, {
    timeout: 1_000,
    retryPolicy: { maxAttempts: 2, jitter: false },
    errorHandler: signaler,
  })
  .addNode("conclure", ({ constats }) => {
    console.log(constats);
    return {};
  })
  .addConditionalEdges(START, envoyer, ["analyser"])
  .addEdge("analyser", "conclure")
  .addEdge("conclure", END)
  .compile();

await graphe.invoke({}).catch((erreur) => noter(String(erreur)));
