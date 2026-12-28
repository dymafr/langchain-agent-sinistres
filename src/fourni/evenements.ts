// Les événements que la console sait afficher. Un événement change l'état, l'état redessine l'écran.

export interface Dossier {
  id: string;
  titre: string;
  assure: string;
  lieu: string;
  date: string;
  declaration: string;
}

/** Une zone touchée. Sans cadre, la console teinte toute la pièce du plan qui porte ce nom. Le cadre est en centimètres. */
export interface Zone {
  piece: string;
  dommage?: string | null;
  cadre?: [x: number, y: number, largeur: number, hauteur: number];
}

export interface Poste {
  id: string;
  nom: string;
  zones: string[];
  quantite: number;
  unite: string;
  prix: number;
  devis: number;
  retenu: number;
  motif?: string;
}

/** Ce que l'agent a établi sur le dossier. Chaque envoi complète le précédent. */
export interface Fiche {
  faits?: { texte: string; source: string }[];
  pieces?: { nom: string; recue: boolean }[];
  zones?: Zone[];
  origine?: [x: number, y: number];
  postes?: Poste[];
  controles?: { nom: string; reussi: boolean; detail: string }[];
  indemnite?: { devis: number; nonGaranti: number; vetuste: number; franchise: number; montant: number };
}

/** Un champ lu dans une pièce. Le cadre est en fractions de la page, pour surligner au bon endroit. */
export interface Champ {
  nom: string;
  valeur: string;
  page: number;
  cadre: [x: number, y: number, largeur: number, hauteur: number];
}

export type StatutTache = "pending" | "in_progress" | "completed";

/** Ce que la personne répond à l'action proposée, dans la forme attendue par le middleware. */
export type Decision =
  | { type: "approve" }
  | { type: "edit"; edited_action: { name: string; args: Record<string, unknown> } }
  | { type: "reject"; message: string };

export type Evenement =
  // L'exécution
  | { type: "execution.debut" }
  | { type: "execution.numero"; execution: string } // sur Agent Server : un avis la désigne
  | { type: "execution.fin"; statut: "termine" | "erreur"; erreur?: string }
  | { type: "message.morceau"; messageId: string; texte: string }
  | { type: "reflexion.morceau"; texte: string }
  // Les appels au modèle
  | { type: "modele.debut"; appelId: string; modele: string }
  | { type: "modele.fin"; appelId: string; entree: number; sortie: number; entreeEnCache: number; cout?: number }
  | { type: "modele.erreur"; appelId: string; erreur: string }
  // Les outils
  | { type: "outil.debut"; appelId: string; tentative: number; nom: string; entree: unknown }
  | { type: "outil.progres"; appelId: string; donnees: string }
  | { type: "outil.fin"; appelId: string; resultat: unknown }
  | { type: "outil.erreur"; appelId: string; erreur: string }
  // Le dossier
  | { type: "contrat.lu"; contrat: Record<string, string | number> }
  | { type: "fiche.mise-a-jour"; fiche: Fiche }
  | { type: "champs.lus"; piece: string; champs: Champ[] }
  | { type: "clause.citee"; article: string; titre: string; extrait: string }
  | { type: "regle.appliquee"; nom: string; effet: string }
  | { type: "memoire.rappel"; texte: string }
  // Le graphe et les sous-agents
  | { type: "etape.debut"; noeud: string }
  | { type: "etape.fin"; noeud: string }
  | { type: "delegation"; specialiste: string; statut: "commence" | "termine"; mission?: string }
  | { type: "plan"; taches: { texte: string; statut: StatutTache }[] }
  | { type: "fichiers"; noms: string[] }
  // La décision humaine
  | { type: "interruption"; interruptionId: string; action: string; arguments: Record<string, unknown>; description: string; choix: Record<string, string[]> }
  | { type: "reponse"; interruptionId: string; decision: Decision }
  // La trace
  | { type: "trace"; url: string };

/** Les événements que votre code peut envoyer lui-même, par config.writer : ils arrivent dans le mode « custom ». */
export const EVENEMENTS_ECRITS = new Set<string>(["contrat.lu", "fiche.mise-a-jour", "champs.lus", "clause.citee", "regle.appliquee", "memoire.rappel", "etape.debut", "delegation", "trace"]);
