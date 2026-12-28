// Au terminal : montrer ce que l'agent veut faire, et lire la décision.
import { createInterface } from "node:readline/promises";
import type { Decision, HITLRequest } from "langchain";

/** Une décision par action demandée, dans le même ordre. */
export async function decider({ actionRequests }: HITLRequest) {
  const clavier = createInterface(process.stdin, process.stdout);
  const decisions: Decision[] = [];
  for (const { name, args, description } of actionRequests) {
    console.log(`\n${description}\nDossier : ${args.dossier}`);
    console.log(`Rapport à relire : rapports/${args.dossier}.md`);
    console.log(`Message : ${args.message}\n`);
    const choix = await clavier.question("oui, modifier ou non ? ");
    if (choix === "oui") {
      decisions.push({ type: "approve" });
    } else if (choix === "modifier") {
      const message = await clavier.question("Nouveau message : ");
      const editedAction = { name, args: { ...args, message } };
      decisions.push({ type: "edit", editedAction });
    } else {
      const raison = await clavier.question("Pourquoi ? ");
      const message = `Le gestionnaire refuse, rien n'est parti.\nSa consigne : ${raison}`;
      decisions.push({ type: "reject", message });
    }
  }
  clavier.close();
  return decisions;
}
