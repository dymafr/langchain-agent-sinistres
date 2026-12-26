// Un article cité doit avoir été lu. La console montre alors son texte.
import { RemoveMessage, type BaseMessage } from "@langchain/core/messages";
import { AIMessage, createMiddleware, ToolMessage } from "langchain";
import type { Article } from "./conditions.ts";

/** Les articles que l'outil a rendus dans cette conversation. */
function articlesLus(messages: BaseMessage[]) {
  const lus = new Map<string, Article>();
  for (const message of messages) {
    if (!ToolMessage.isInstance(message)) continue;
    if (message.name !== "chercher_clause") continue;
    const articles: Article[] = message.artifact ?? [];
    for (const article of articles) lus.set(article.numero, article);
  }
  return lus;
}

export function verifierCitations(reponse: string, messages: BaseMessage[]) {
  const lus = articlesLus(messages);
  const cites = [...new Set(reponse.match(/\b\d\.\d\b/g))];
  return {
    inconnus: cites.filter((numero) => !lus.has(numero)),
    articles: cites.flatMap((numero) => lus.get(numero) ?? []),
  };
}

const REFUS = `J'ai cité un article que je n'ai pas lu, ma réponse est retirée.
Reposez la question, ou ouvrez les conditions générales.`;

export const controleCitations = createMiddleware({
  name: "ControleCitations",
  afterModel: ({ messages }, { writer }) => {
    const reponse = messages.at(-1);
    if (!AIMessage.isInstance(reponse)) return;
    if (reponse.tool_calls?.length) return; // pas encore une réponse

    const { inconnus, articles } = verifierCitations(reponse.text, messages);
    if (inconnus.length > 0) {
      writer?.({
        type: "regle.appliquee",
        nom: `Article jamais lu : ${inconnus.join(", ")}`,
        effet: "Réponse remplacée",
      });
      const retrait = new RemoveMessage({ id: reponse.id! });
      return { messages: [retrait, new AIMessage(REFUS)] };
    }
    for (const { numero, titre, texte } of articles) {
      writer?.({
        type: "clause.citee", article: numero, titre, extrait: texte,
      });
    }
  },
});
