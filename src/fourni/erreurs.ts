// Les erreurs courantes, expliquées en une phrase. Le détail reste dans le terminal.
export function expliquer(erreur: unknown): string {
  const e = erreur as { message?: string; status?: number; code?: string };
  const texte = e?.message ?? String(erreur);
  if (/api key|authentication/i.test(texte) && !e.status) return "Il manque une clé d'API dans le fichier .env.";
  if (e?.status === 401) return "Le fournisseur refuse la clé d'API : vérifiez le fichier .env.";
  if (e?.status === 404) return "Ce modèle n'existe pas chez le fournisseur : vérifiez son nom, lettre par lettre.";
  if (e?.status === 402 || /credit balance/i.test(texte)) return "Votre crédit est épuisé chez le fournisseur : regardez votre solde dans sa Console.";
  if (/usage limits/i.test(texte)) return "Votre limite de dépense est atteinte : regardez-la dans la Console du fournisseur.";
  if (e?.status === 429) return "Trop de demandes à la fois : patientez un instant.";
  if (e?.status && e.status >= 500) return "Le fournisseur du modèle a un problème. Réessayez dans un instant.";
  if ((e as Error)?.name === "ModelCallLimitMiddlewareError") {
    return "Cette demande dépasse le nombre d'étapes permis : "
      + "découpez-la en plusieurs questions.";
  }
  if ((e as Error)?.name === "PIIDetectionError") {
    return "Votre message contient un numéro de carte bancaire : "
      + "retirez-le, puis renvoyez votre demande.";
  }
  const paquet = /Unable to import (\S+?)\. /.exec(texte)?.[1];
  if (paquet) return `Le paquet de ce fournisseur manque : lancez npm install ${paquet}.`;
  if (/fetch failed/i.test(texte)) return "Le modèle ne répond pas à son adresse : s'il tourne sur votre poste, est-il lancé ?";
  if (e?.code === "ERR_MODULE_NOT_FOUND") return "Un paquet manque : lancez npm install.";
  const [ligne = "Erreur inconnue."] = texte.split("\n");
  return ligne.length > 160 ? `${ligne.slice(0, 159)}…` : ligne;
}
