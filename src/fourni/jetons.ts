// Des jetons signés, au nom d'un gestionnaire : un secret par usage, et une durée.
// artisans : partagé avec le partenaire. session : la connexion à la console, relue par Agent Server.
import { createHmac, timingSafeEqual } from "node:crypto";

const MINUTE = 60 * 1000;

function creerJetons(variable: string, duree: number) {
  function signature(contenu: string) {
    const secret = process.env[variable];
    if (!secret) throw new Error(`${variable} manque dans .env.`);
    return createHmac("sha256", secret).update(contenu).digest("base64url");
  }

  return {
    duree,
    signer(identifiant: string, maintenant = Date.now()) {
      const donnees = { identifiant, fin: maintenant + duree };
      const contenu = Buffer.from(JSON.stringify(donnees)).toString("base64url");
      return `${contenu}.${signature(contenu)}`;
    },
    /** L'identifiant du gestionnaire, ou rien si le jeton est faux ou périmé. */
    lire(jeton: string, maintenant = Date.now()) {
      const [contenu = "", recue = ""] = jeton.split(".");
      const attendue = Buffer.from(signature(contenu));
      const lue = Buffer.from(recue);
      if (lue.length !== attendue.length) return;
      if (!timingSafeEqual(lue, attendue)) return;
      const donnees = JSON.parse(Buffer.from(contenu, "base64url").toString());
      if (donnees.fin > maintenant) return donnees.identifiant as string;
    },
  };
}

export const session = creerJetons("SESSION_SECRET", 8 * 60 * MINUTE);
export const { signer, lire: lireJeton } = creerJetons("ARTISANS_SECRET", 5 * MINUTE);
