// Des jetons signés, valables cinq minutes, au nom d'un gestionnaire.
// Ormelune et son partenaire partagent le secret ARTISANS_SECRET.
import { createHmac, timingSafeEqual } from "node:crypto";

const DUREE = 5 * 60 * 1000;

function signature(contenu: string) {
  const secret = process.env.ARTISANS_SECRET;
  if (!secret) throw new Error("ARTISANS_SECRET manque dans .env.");
  return createHmac("sha256", secret).update(contenu).digest("base64url");
}

export function signer(identifiant: string, maintenant = Date.now()) {
  const donnees = { identifiant, fin: maintenant + DUREE };
  const contenu = Buffer.from(JSON.stringify(donnees)).toString("base64url");
  return `${contenu}.${signature(contenu)}`;
}

/** L'identifiant du gestionnaire, ou rien si le jeton est faux ou périmé. */
export function lireJeton(jeton: string, maintenant = Date.now()) {
  const [contenu = "", recue = ""] = jeton.split(".");
  const attendue = Buffer.from(signature(contenu));
  const lue = Buffer.from(recue);
  if (lue.length !== attendue.length) return;
  if (!timingSafeEqual(lue, attendue)) return;
  const donnees = JSON.parse(Buffer.from(contenu, "base64url").toString());
  if (donnees.fin > maintenant) return donnees.identifiant as string;
}
