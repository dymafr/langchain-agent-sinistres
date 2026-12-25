import { initChatModel } from "langchain";

// Le nom du modèle vient de .env, sous la forme fournisseur:modèle.
export const modele = await initChatModel(
  process.env.MODELE || "anthropic:claude-haiku-5-5",
  {
    outputConfig: { effort: "low" },
    maxTokens: 2000,
    maxRetries: 2,
    clientOptions: { timeout: 30_000 },
  },
);

// npm run modele : une question au modèle seul, sans l'agent.
if (import.meta.main) {
  const reponse = await modele.invoke(
    "Un flexible d'évier vient de lâcher. Que faire en premier ? Une phrase.",
  );
  console.log(reponse.text);
  console.log(`Modèle : ${reponse.response_metadata.model}`);
}
