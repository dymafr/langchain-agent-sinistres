import { initChatModel } from "langchain";

const REGLAGES = {
  outputConfig: { effort: "low" },
  maxTokens: 2000,
  maxRetries: 2,
  clientOptions: { timeout: 30_000 },
};

// Les noms des modèles viennent de .env, sous la forme fournisseur:modèle.
export const modele = await initChatModel(
  process.env.MODELE || "anthropic:claude-haiku-5-5", REGLAGES,
);
export const repli = await initChatModel(
  process.env.MODELE_REPLI || "anthropic:claude-sonnet-5-6", REGLAGES,
);

// npm run modele : une question au modèle seul, sans l'agent.
if (import.meta.main) {
  const reponse = await modele.invoke(
    "Un flexible d'évier vient de lâcher. Que faire en premier ? Une phrase.",
  );
  console.log(reponse.text);
  console.log(`Modèle : ${reponse.response_metadata.model}`);
}
