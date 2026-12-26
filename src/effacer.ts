// npm run effacer : deux gestionnaires, une seule mémoire à effacer.
import { agent } from "./agent.ts";
import { contexteDe } from "./contexte.ts";
import { effacerTout, ouvrir } from "./conversations.ts";
import { armoire, preferencesDe, retenir } from "./preferences.ts";

async function demander(gestionnaire: string, question: string) {
  const { messages } = await agent.invoke(
    { messages: [{ role: "user", content: question }] },
    {
      context: await contexteDe(gestionnaire),
      configurable: { thread_id: await ouvrir(armoire, gestionnaire, "essai") },
    },
  );
  console.log(`\n[${gestionnaire}] ${question}\n→ ${messages.at(-1)!.text}`);
}

await retenir(armoire, "c.dumont", "ordre", "Commence par la pièce qui manque.");
await retenir(armoire, "k.haddad", "longueur", "Réponds en dix mots au plus.");
const derniere = "Quelle était ma question précédente ?";

await demander("c.dumont", "Où en est ORM-2041 ?");
await demander("k.haddad", derniere); // la même conversation « essai »
await demander("c.dumont", derniere);

console.log("\nEffacé :", await effacerTout(armoire, "c.dumont"));
await demander("c.dumont", derniere);
console.log();
for (const g of ["c.dumont", "k.haddad"]) {
  const reste = (await preferencesDe(armoire, g)).split("\n- ").slice(1);
  console.log(`${g} : ${reste.join(", ") || "aucune préférence"}`);
}
