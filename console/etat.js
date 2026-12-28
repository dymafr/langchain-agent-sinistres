// L'état d'un dossier. Il ne change que par recevoir(etat, evenement) : l'écran entier s'en déduit.
export const nouvelEtat = () => ({ statut: "pret", conversation: null, messages: [], journal: [], appels: [], duree: 0, fiche: {}, attentes: [], erreur: null });

/** Une nouvelle demande : le fil de la conversation continue, l'exécution affichée repart de zéro. */
export function commencer(etat, question) {
  if (question) etat.messages.push({ auteur: "vous", texte: question });
  Object.assign(etat, { statut: "cours", journal: [], appels: [], duree: 0, attentes: [], erreur: null, execution: undefined });
}

export function recevoir(etat, e) {
  etat.journal.push(e);
  etat.duree = Math.max(etat.duree, e.t ?? 0);
  const ouvrir = (appel) => etat.appels.push({ debut: e.t, ...appel });
  const fermer = (id, suite) => Object.assign(etat.appels.findLast((a) => a.id === id && a.fin === undefined) ?? {}, { fin: e.t, ...suite });
  switch (e.type) {
    case "execution.fin":
      etat.statut = e.statut;
      etat.erreur = e.erreur ?? null;
      for (const a of etat.appels) if (a.fin === undefined) Object.assign(a, { fin: e.t, erreur: "Interrompu" });
      break;
    case "execution.numero": etat.execution = e.execution; break;
    case "message.morceau": {
      let message = etat.messages.find((m) => m.id === e.messageId);
      if (!message) etat.messages.push((message = { auteur: "agent", id: e.messageId, texte: "", debut: e.t, execution: etat.execution }));
      message.texte += e.texte;
      break;
    }
    case "modele.debut": ouvrir({ id: e.appelId, sorte: "modele", nom: e.modele }); break;
    case "modele.fin": fermer(e.appelId, { entree: e.entree, sortie: e.sortie, cout: e.cout }); break;
    case "modele.erreur": fermer(e.appelId, { erreur: e.erreur }); break;
    case "outil.debut": ouvrir({ id: e.appelId, sorte: "outil", nom: e.nom, tentative: e.tentative }); break;
    case "outil.fin": fermer(e.appelId); break;
    case "outil.erreur": fermer(e.appelId, { erreur: e.erreur }); break;
    // Une règle de l'agent écarte la réponse qui vient de s'afficher.
    case "regle.appliquee": {
      const dernier = etat.messages.at(-1);
      if (dernier?.auteur === "agent") dernier.regle = `${e.nom}. ${e.effet}.`;
      break;
    }
    // Un article lu, puis cité : son texte s'affiche sous la réponse.
    case "clause.citee": {
      const dernier = etat.messages.at(-1);
      if (dernier?.auteur === "agent") (dernier.clauses ??= []).push(e);
      break;
    }
    // L'agent propose une action : il attend, et la demande est finie.
    case "interruption":
      etat.attentes.push(e);
      etat.statut = "attente";
      for (const a of etat.appels) if (a.fin === undefined) a.fin = e.t;
      break;
    case "reponse": etat.messages.push({ auteur: "vous", decision: e.decision }); break;
    case "fiche.mise-a-jour": Object.assign(etat.fiche, e.fiche); break;
  }
}

/** Les totaux de l'exécution. Le coût n'existe que si chaque appel au modèle en a un. */
export function totaux(etat) {
  const finis = etat.appels.filter((a) => a.sorte === "modele" && a.entree !== undefined);
  const somme = (nom) => finis.reduce((total, a) => total + a[nom], 0);
  return {
    connus: finis.length > 0, entree: somme("entree"), sortie: somme("sortie"),
    cout: finis.length && finis.every((a) => a.cout !== undefined) ? somme("cout") : undefined,
    premierMot: etat.journal.find((e) => e.type === "message.morceau")?.t,
  };
}
