// npm run chercher "question" : les articles trouvés, sans modèle ni agent.
import { parMots } from "./clauses.ts";
import { parSens } from "./recherche.ts";

const question = process.argv[2] ?? "Qui paie le flexible cassé ?";

console.log("Par les mots");
for (const { numero, titre } of parMots(question)) {
  console.log(`  ${numero}  ${titre}`);
}

console.log("Par le sens");
for (const { numero, titre, distance } of await parSens(question)) {
  console.log(`  ${numero}  ${distance.toFixed(2)}  ${titre}`);
}
