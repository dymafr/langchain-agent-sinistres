// Ce que l'agent sait de son travail, avant toute question.
import { readFileSync } from "node:fs";

/** La version en service. */
export const VERSION = "v4";

/** Une version des consignes : un fichier du dossier consignes. */
export const lireConsignes = (version: string) =>
  readFileSync(`consignes/${version}.md`, "utf8").trimEnd();

// Ce qui change d'une demande à l'autre.
export function situation(maintenant: Date, nom: string) {
  const jour = maintenant.toLocaleDateString("fr-FR", {
    dateStyle: "long",
    timeZone: "Europe/Paris",
  });
  return `\n\n# Situation\nNous sommes le ${jour}.
Tu réponds à ${nom}, gestionnaire.`;
}
