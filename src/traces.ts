// Les étiquettes de chaque demande, pour la retrouver dans LangSmith.
import projet from "../package.json" with { type: "json" };
import type { Contexte } from "./contexte.ts";

export function reglagesDeTrace(dossier: string, contexte: Contexte) {
  return {
    runName: "agent-sinistres",
    tags: ["console"],
    metadata: {
      dossier,
      gestionnaire: contexte.identifiant,
      version: projet.version,
    },
  };
}
