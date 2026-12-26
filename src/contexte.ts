// Ce que l'application sait de l'utilisateur, et que le modèle ne choisit pas.
import { readFile } from "node:fs/promises";
import type { ToolRuntime } from "langchain";
import * as z from "zod";

export const CONTEXTE = z.object({
  identifiant: z.string(),
  nom: z.string(),
  dossiers: z.array(z.string()), // ceux qu'il a le droit de lire
  peutDemander: z.boolean(), // a-t-il le droit de demander une pièce ?
});

export type Contexte = z.infer<typeof CONTEXTE>;
export type Execution = ToolRuntime<unknown, typeof CONTEXTE>;

export async function contexteDe(identifiant: string): Promise<Contexte> {
  const texte = await readFile("donnees/compagnie/gestionnaires.json", "utf8");
  const gestionnaires: Contexte[] = JSON.parse(texte);
  const trouve = gestionnaires.find((g) => g.identifiant === identifiant);
  if (!trouve) throw new Error(`Gestionnaire inconnu : ${identifiant}.`);
  return trouve;
}

export function verifierAcces(dossier: string, { context }: Execution) {
  if (context.dossiers.includes(dossier)) return;
  throw new Error(`Accès refusé au dossier ${dossier}.
Dis-le au gestionnaire, sans rien ajouter sur ce dossier.`);
}

export function verifierDemande({ context }: Execution) {
  if (context.peutDemander) return;
  throw new Error(`Ce gestionnaire peut lire, pas demander de pièce.
Dis-le, et n'essaie pas autrement.`);
}
