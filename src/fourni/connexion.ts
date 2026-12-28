// La session de la console : un jeton signé, dans un cookie que le JavaScript de la page ne peut pas lire.
// Sur votre poste, un menu choisit le gestionnaire. En production, ce menu n'existe pas : la connexion de l'entreprise le remplace,
// et appelle ouvrirSession une fois la personne reconnue.
import type { IncomingMessage, ServerResponse } from "node:http";
import { session } from "./jetons.ts";

const PRODUCTION = process.env.NODE_ENV === "production";
export const CHOIX_LIBRE = !PRODUCTION;

/** Le jeton de la demande et la personne qu'il désigne, ou rien. */
export function lireSession(requete: IncomingMessage) {
  const jeton = /(?:^|;\s*)session=([^;]+)/.exec(requete.headers.cookie ?? "")?.[1];
  const identifiant = jeton && session.lire(jeton);
  return jeton && identifiant ? { jeton, identifiant } : undefined;
}

export function ouvrirSession(reponse: ServerResponse, identifiant: string) {
  const reglages = ["HttpOnly", "SameSite=Strict", "Path=/", `Max-Age=${session.duree / 1000}`, ...(PRODUCTION ? ["Secure"] : [])];
  reponse.setHeader("set-cookie", [`session=${session.signer(identifiant)}`, ...reglages].join("; "));
}
