// npm run boucle : ce qui se passe entre deux appels au modèle.
import {
  HumanMessage, SystemMessage, type BaseMessage, type StructuredTool,
} from "langchain";
import { contexteDe } from "./contexte.ts";
import { modele } from "./modele.ts";
import { lireContrat, lireSuivi, trouverDossier } from "./outils.ts";

const outils: StructuredTool[] = [trouverDossier, lireContrat, lireSuivi];
const context = await contexteDe("k.haddad");
const modeleOutille = modele.bindTools(outils);

const messages: BaseMessage[] = [
  new SystemMessage("Tu instruis des sinistres. Réponds en une phrase."),
  new HumanMessage("Mme Morvan est-elle assurée contre le vol ?"),
];

for (let tour = 1; tour <= 5; tour++) {
  const reponse = await modeleOutille.invoke(messages);
  messages.push(reponse);
  const lus = reponse.usage_metadata?.input_tokens;
  console.log(`\nTour ${tour} : ${lus} jetons lus`);

  if (!reponse.tool_calls?.length) {
    console.log(reponse.text);
    break;
  }

  for (const appel of reponse.tool_calls) {
    const outil = outils.find((o) => o.name === appel.name);
    if (!outil) throw new Error(`Outil inconnu : ${appel.name}`);
    const resultat = await outil.invoke(appel, { context });
    messages.push(resultat);
    console.log("Demande :", appel.name, appel.args);
    console.log("Résultat :", resultat.content);
  }
}

console.log("\nMessages :", messages.map((m) => m.type).join(", "));
