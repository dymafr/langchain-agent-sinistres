// Qui parle au serveur d'agents, et ce que cette personne peut y faire.
import { Auth, HTTPException } from "@langchain/langgraph-sdk/auth";
import type { Command } from "@langchain/langgraph-sdk";
import "./environnement.ts"; // en premier : rien ne part à moitié réglé
import { contexteDe } from "./contexte.ts";
import { session } from "./fourni/jetons.ts";

const refuser = (status: number, message: string) =>
  new HTTPException(status, { message });

export const auth = new Auth()
  // Qui êtes-vous ? Le jeton de session le dit, et sa signature le prouve.
  .authenticate(async (requete) => {
    const entete = requete.headers.get("authorization") ?? "";
    const identifiant = session.lire(entete.replace("Bearer ", ""));
    if (!identifiant) throw refuser(401, "Connectez-vous.");
    const personne = await contexteDe(identifiant).catch(() => null);
    if (!personne) throw refuser(401, "Compte inconnu.");
    return {
      identity: identifiant, display_name: personne.nom, permissions: [],
    };
  })
  // Tout est refusé, sauf ce qui suit.
  .on("*", () => false)
  // Un fil porte le nom de son gestionnaire, et un dossier qu'il suit.
  .on("threads:create", async ({ value, user }) => {
    const { dossiers } = await contexteDe(user.identity);
    const dossier = String(value.metadata?.dossier);
    if (!dossiers.includes(dossier)) throw refuser(403, "Dossier inconnu.");
    value.metadata = { dossier, gestionnaire: user.identity };
    return { gestionnaire: user.identity };
  })
  // Il lit, cherche et supprime les siens. Les autres : 404.
  .on(["threads:read", "threads:search", "threads:delete"],
    ({ user }) => ({ gestionnaire: user.identity }))
  // Il lance l'agent, sur un fil déjà créé, donc déjà vérifié.
  .on("threads:create_run", async ({ value, user }) => {
    const neuf = !value.thread_id || value.if_not_exists === "create";
    if (neuf) throw refuser(403, "Créez d'abord le fil.");
    // Répondre à une question, oui. Changer l'état ou l'étape, non.
    const { update, goto }: Command = value.kwargs.command ?? {};
    if (update || goto) throw refuser(403, "Répondez seulement.");
    // Le serveur n'écrit qu'à notre logiciel de gestion.
    const { webhook } = value.kwargs;
    if (webhook && webhook !== process.env.GESTION_WEBHOOK) {
      throw refuser(403, "Adresse de webhook refusée.");
    }
    // Le contexte vient d'ici, jamais de la demande.
    value.kwargs.context = await contexteDe(user.identity);
    return { gestionnaire: user.identity };
  });
