// npm run longue : douze questions de suite, et ce que le modèle relit.
import { AIMessage } from "langchain";
import { agent } from "./agent.ts";
import { contexteDe } from "./contexte.ts";

const QUESTIONS = [
  "ORM-2041 : quelle est la franchise ?",
  "Quelles pièces avons-nous reçues ?",
  "Et pour ORM-2058, quelle est la franchise ?",
  "Quelles pièces manquent sur ce dossier ?",
  "Son contrat est-il encore valable aujourd'hui ?",
  "Quels sont tous mes dossiers ?",
  "Reviens à ORM-2041 : quelle est la formule ?",
  "Quel est le plafond de ce contrat ?",
  "Que dit la note de suivi de ce dossier ?",
  "Quel dossier a la franchise la plus basse ?",
  "Et le plafond le plus haut ?",
  "Quelle était ma toute première question ?",
];

const reglages = {
  context: await contexteDe("c.dumont"),
  configurable: { thread_id: "longue" },
};
let reponse = "";
for (const [i, question] of QUESTIONS.entries()) {
  const { messages } = await agent.invoke(
    { messages: [{ role: "user", content: question }] }, reglages,
  );
  const dernier = messages.findLast((m) => AIMessage.isInstance(m))!;
  const lus = dernier.usage_metadata?.input_tokens;
  console.log(`${i + 1}. ${messages.length} messages, ${lus} jetons lus`);
  reponse = dernier.text;
}
console.log(`\n${QUESTIONS.at(-1)}\n→ ${reponse}`);
