// Ce que l'expert a le droit d'écrire, et ce qui attend un accord.
import type { FilesystemPermission } from "deepagents";
import type { InterruptOnConfig } from "langchain";

// La première règle qui correspond l'emporte. Sans règle : permis.
export const DROITS: FilesystemPermission[] = [
  { operations: ["write"], paths: ["/rapports/*.md"], mode: "allow" },
  { operations: ["write"], paths: ["/**"], mode: "deny" },
];

export const LECTURE_SEULE: FilesystemPermission[] = [
  { operations: ["write"], paths: ["/**"], mode: "deny" },
];

// Ces outils attendent la décision d'une personne.
export const ACCORDS: Record<string, InterruptOnConfig> = {
  envoyer_rapport: {
    allowedDecisions: ["approve", "edit", "reject"],
    description: "L'expert veut envoyer ce rapport à l'assuré.",
  },
};
