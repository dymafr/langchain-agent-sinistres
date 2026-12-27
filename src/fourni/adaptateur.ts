// L'adaptateur : il lit le flux de l'agent et le traduit en événements de la console.
// Il ne simule rien : sans donnée dans le flux, il n'envoie rien.
import { AIMessage, AIMessageChunk, ToolMessage } from "@langchain/core/messages";
import { isToolApprovalInterrupt } from "langchain";
import { EVENEMENTS_ECRITS, type Evenement, type Fiche } from "./evenements.ts";

/** Les modes demandés à stream(). Avec subgraphs: true, chaque élément du flux est [espace, mode, morceau]. */
export const MODES = ["messages", "tools", "updates", "values", "custom"] as const;
export type Mode = (typeof MODES)[number];

export interface Usage {
  modele: string;
  entree: number;
  sortie: number;
  entreeEnCache: number;
}
/** Calcule le coût d'un appel, en dollars. */
export type CalculerCout = (usage: Usage) => number | undefined;

/** Suit chaque appel au modèle. À passer à stream() dans callbacks : aucun mode du flux ne dit quand un appel commence. */
export function creerSuivi(envoyer: (e: Evenement) => void, calculerCout?: CalculerCout) {
  const modeles = new Map<string, string>();
  return {
    handleChatModelStart(_modele: unknown, _messages: unknown, appelId: string, _parent?: string, _extra?: unknown, _tags?: string[], infos?: Record<string, unknown>) {
      const modele = String(infos?.ls_model_name ?? "modèle inconnu");
      modeles.set(appelId, modele);
      envoyer({ type: "modele.debut", modele, appelId });
    },
    handleLLMEnd(resultat: any, appelId: string) {
      const jetons = resultat.generations?.[0]?.[0]?.message?.usage_metadata;
      const usage = { entree: jetons?.input_tokens ?? 0, sortie: jetons?.output_tokens ?? 0, entreeEnCache: jetons?.input_token_details?.cache_read ?? 0 };
      const cout = calculerCout?.({ modele: modeles.get(appelId)!, ...usage });
      envoyer({ type: "modele.fin", ...usage, ...(cout !== undefined && { cout }), appelId });
    },
    handleLLMError(erreur: any, appelId: string) {
      envoyer({ type: "modele.erreur", erreur: erreur?.message ?? String(erreur), appelId });
    },
  };
}

/** Crée un traducteur pour une exécution : il garde ce qu'il a déjà envoyé, pour n'envoyer que ce qui change. */
export function creerAdaptateur(etapes: string[] = []) {
  const messagesEnMorceaux = new Set<string>();
  const messagesEntiers = new Set<string>();
  const tentatives = new Map<string, number>();
  const dernierEnvoi = new Map<string, string>();
  const interruptionsVues = new Set<string>();

  return function traduire(espace: string[], mode: Mode, morceau: any): Evenement[] {
    if (mode === "messages") return traduireMessage(morceau[0]);
    if (mode === "tools") return traduireOutil(morceau);
    if (mode === "updates") return traduireEtape(espace, morceau);
    if (mode === "values") return traduireEtat(espace, morceau);
    return EVENEMENTS_ECRITS.has(morceau?.type) ? [morceau] : [];
  };

  function traduireMessage(message: any): Evenement[] {
    const enMorceaux = AIMessageChunk.isInstance(message);
    if (!enMorceaux && !AIMessage.isInstance(message)) return [];
    const id = message.id ?? "message";
    // Un modèle sans flux donne son message d'un bloc : on ne le montre que s'il n'est pas déjà arrivé en morceaux.
    if (!enMorceaux && (messagesEnMorceaux.has(id) || messagesEntiers.has(id))) return [];
    (enMorceaux ? messagesEnMorceaux : messagesEntiers).add(id);
    const evenements: Evenement[] = [];
    for (const bloc of message.contentBlocks as any[]) {
      if (bloc.type === "reasoning" && bloc.reasoning) evenements.push({ type: "reflexion.morceau", texte: String(bloc.reasoning) });
    }
    if (message.text) evenements.push({ type: "message.morceau", texte: message.text, messageId: id });
    return evenements;
  }

  function traduireOutil(o: any): Evenement[] {
    const appelId = o.toolCallId ?? o.name;
    if (o.event === "on_tool_start") {
      // Un outil relancé recommence avec le même identifiant d'appel.
      const tentative = (tentatives.get(appelId) ?? 0) + 1;
      tentatives.set(appelId, tentative);
      return [{ type: "outil.debut", appelId, tentative, nom: o.name, entree: lireJson(o.input) }];
    }
    if (o.event === "on_tool_event") return [{ type: "outil.progres", appelId, donnees: enTexte(o.data) }];
    if (o.event === "on_tool_error") return [{ type: "outil.erreur", appelId, erreur: o.error?.message ?? enTexte(o.error) }];
    if (o.event !== "on_tool_end") return [];
    const message = ToolMessage.isInstance(o.output) ? o.output : undefined;
    if (message?.status === "error") return [{ type: "outil.erreur", appelId, erreur: message.text }];
    // L'artefact d'un outil n'est pas envoyé au modèle : il sert à l'application, ici à remplir la console.
    const { contrat, fiche } = (message?.artifact ?? {}) as { contrat?: Record<string, string | number>; fiche?: Fiche };
    return [
      { type: "outil.fin", appelId, resultat: lireJson(message ? message.text : o.output) },
      ...(contrat ? [{ type: "contrat.lu", contrat } as const] : []),
      ...(fiche ? [{ type: "fiche.mise-a-jour", fiche } as const] : []),
    ];
  }

  function traduireEtape(espace: string[], maj: Record<string, any>): Evenement[] {
    return Object.entries(maj).flatMap(([noeud, contenu]): Evenement[] => {
      if (noeud === "__interrupt__") return contenu.flatMap(traduireInterruption);
      return espace.length === 0 && etapes.includes(noeud) ? [{ type: "etape.fin", noeud }] : [];
    });
  }

  /** Une action de l'agent attend l'accord d'une personne. */
  function traduireInterruption(interruption: any): Evenement[] {
    if (!isToolApprovalInterrupt(interruption) || interruptionsVues.has(interruption.id!)) return []; // celle d'un sous-graphe remonte aussi dans son parent
    interruptionsVues.add(interruption.id!);
    const { name, args, description } = interruption.value!;
    return [{ type: "interruption", interruptionId: interruption.id!, action: name, arguments: args, description, choix: choixPermis(interruption.response_schema) }];
  }

  function traduireEtat(espace: string[], etat: Record<string, any>): Evenement[] {
    if (espace.length > 0 || !etat) return [];
    const evenements: Evenement[] = [];
    const fiche: Fiche | undefined = etat.fiche ?? etat.structuredResponse;
    if (fiche && aChange("fiche", fiche)) evenements.push({ type: "fiche.mise-a-jour", fiche });
    if (Array.isArray(etat.todos) && aChange("todos", etat.todos)) evenements.push({ type: "plan", taches: etat.todos.map((t: any) => ({ texte: t.content, statut: t.status })) });
    const noms = Object.keys(etat.files ?? {});
    if (noms.length && aChange("files", noms)) evenements.push({ type: "fichiers", noms });
    return evenements;
  }

  function aChange(nom: string, valeur: unknown) {
    const texte = JSON.stringify(valeur);
    if (dernierEnvoi.get(nom) === texte) return false;
    dernierEnvoi.set(nom, texte);
    return true;
  }
}

/** Les arguments dont l'outil fixe la liste des valeurs : la console les propose dans un menu. */
function choixPermis(schema: any): Record<string, string[]> {
  const formes: any[] = schema?.oneOf ?? schema?.anyOf ?? [schema];
  const champs = formes.map((f) => f?.properties?.edited_action?.properties?.args?.properties).find(Boolean) ?? {};
  return Object.fromEntries(Object.entries<any>(champs).filter(([, c]) => Array.isArray(c.enum)).map(([nom, c]) => [nom, c.enum]));
}

function lireJson(valeur: unknown): unknown {
  if (typeof valeur !== "string") return valeur;
  try {
    return JSON.parse(valeur);
  } catch {
    return valeur;
  }
}

const enTexte = (valeur: unknown) => (typeof valeur === "string" ? valeur : JSON.stringify(valeur) ?? "");
