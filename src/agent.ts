import { createAgent, initChatModel } from "langchain";

const CONSIGNES = `Tu instruis les sinistres d'Ormelune,
un assureur habitation.
Un gestionnaire te transmet une déclaration.
Résume les faits, puis dis quoi vérifier.
Tu n'as pas accès au contrat :
ne conclus ni sur la garantie,
ni sur un montant.
Réponds en français, sans mise en forme,
en quatre phrases au plus.`;

const modele = await initChatModel("anthropic:claude-haiku-5-5", {
  outputConfig: { effort: "low" },
});

export const agent = createAgent({
  model: modele,
  systemPrompt: CONSIGNES,
});

// npm run agent : une question dans le terminal, sans la console.
if (import.meta.main) {
  const declaration = "Le flexible sous l'évier a lâché cette nuit. La cuisine est inondée.";
  const resultat = await agent.invoke({
    messages: [{ role: "user", content: declaration }],
  });
  console.log(resultat.messages.at(-1)?.text);
}
