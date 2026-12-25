// npm run reglages : la même demande, avec des réglages différents.
import { initChatModel } from "langchain";

const DEMANDE = `L'assuré déclare une fuite dans la nuit du 13 au 14 mars.
La facture du plombier est datée du 12 mars.
Que doit éclaircir le gestionnaire ? Deux phrases au plus.`;

async function essayer(effort: string, maxTokens: number) {
  const modele = await initChatModel(
    process.env.MODELE || "anthropic:claude-haiku-5-5",
    { outputConfig: { effort }, maxTokens },
  );
  const debut = performance.now();
  const reponse = await modele.invoke(DEMANDE);
  const secondes = ((performance.now() - debut) / 1000).toFixed(1);

  const sortie = reponse.usage_metadata?.output_tokens;
  const reflexion = reponse.usage_metadata?.output_token_details?.reasoning;
  console.log(`\neffort ${effort}, limite ${maxTokens} : ${secondes} s`);
  console.log(`${sortie} jetons, dont ${reflexion} de réflexion`);
  console.log(`arrêt : ${reponse.response_metadata.normalized_finish_reason}`);
  console.log(reponse.text || "(aucun texte)");
}

await essayer("low", 2000);
await essayer("high", 2000);
await essayer("high", 100);
