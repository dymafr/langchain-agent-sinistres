// Une réponse ne part pas avec un montant que personne n'a vérifié.
import { RemoveMessage } from "@langchain/core/messages";
import { AIMessage, createMiddleware, HumanMessage } from "langchain";

const NOMBRE = String.raw`(?:\d{1,3}(?:\s\d{3})+|\d+)(?:[.,]\d+)?`;
const MONTANT = new RegExp(String.raw`(${NOMBRE})\s?(?:€|euros?)`, "g");
const lire = (n: string) => Number(n.replace(/\s/g, "").replace(",", "."));

/** Les montants d'une réponse qui ne sont dans aucune source. */
export function montantsInconnus(reponse: string, sources: string) {
  const nombres = sources.match(new RegExp(NOMBRE, "g")) ?? [];
  const connus = nombres.map(lire);
  return [...reponse.matchAll(MONTANT)]
    .filter(([, nombre]) => !connus.includes(lire(nombre!)))
    .map(([montant]) => montant);
}

const CORRECTION = `Contrôle automatique : ta réponse contient un montant
qui ne vient ni d'un outil, ni du gestionnaire.
Réécris-la sans ce montant, et sans parler de ce contrôle.`;

const REFUS = `Je ne peux pas répondre sans donner un montant non vérifié.
Calculez-le dans votre logiciel de gestion.`;

export const controleMontants = createMiddleware({
  name: "ControleMontants",
  afterModel: {
    canJumpTo: ["model"],
    hook: ({ messages }, { writer }) => {
      const reponse = messages.at(-1);
      if (!AIMessage.isInstance(reponse)) return;
      if (reponse.tool_calls?.length) return; // pas encore une réponse

      const lus = messages.filter((m) => !AIMessage.isInstance(m));
      const sources = lus.map((m) => m.text).join("\n");
      const inconnus = montantsInconnus(reponse.text, sources);
      if (inconnus.length === 0) return;

      const demande = lus.findLast((m) => HumanMessage.isInstance(m));
      const dejaRefaite = demande?.name === "controle";
      writer?.({
        type: "regle.appliquee",
        nom: `Montant non vérifié : ${inconnus.join(", ")}`,
        effet: dejaRefaite ? "Réponse remplacée" : "Réponse à refaire",
      });

      if (dejaRefaite) {
        const retrait = new RemoveMessage({ id: reponse.id! });
        return { messages: [retrait, new AIMessage(REFUS)] };
      }
      const message = { name: "controle", content: CORRECTION };
      return { messages: [new HumanMessage(message)], jumpTo: "model" };
    },
  },
});
