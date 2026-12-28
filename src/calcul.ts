// Un calcul exact : le modèle écrit un programme, un conteneur l'exécute.
import { execFile } from "node:child_process";
import { randomUUID } from "node:crypto";
import { promisify } from "node:util";
import { tool } from "langchain";
import * as z from "zod";
import { verifierAcces, type Execution } from "./contexte.ts";
import { dossiers } from "./dossiers.ts";

const lancer = promisify(execFile);

// Le bac à sable : un conteneur neuf à chaque calcul, effacé ensuite.
export const BAC = [
  "--rm", "--interactive", "--init",
  "--network", "none", // aucun accès au réseau
  "--read-only", "--user", "node", "--cap-drop", "ALL",
  "--memory", "256m", "--memory-swap", "256m",
  "--cpus", "1", "--pids-limit", "64",
  "node:26-alpine",
  "timeout", "-s", "KILL", "10", // dix secondes, pas plus
  "node", "--input-type=module", "--eval",
];
const DEBUT = `import { readFileSync } from "node:fs";
const texte = readFileSync(0, "utf8");
`;

/** Exécute `code` dans le bac à sable, qui ne reçoit que ce texte. */
export async function executer(code: string, texte: string) {
  const nom = `calcul-${randomUUID()}`;
  const calcul = lancer("docker", ["run", "--name", nom, ...BAC, DEBUT + code]);
  // Seconde limite, hors du conteneur : aucun programme n'y échappe.
  const effacer = () => lancer("docker", ["rm", "--force", nom]).catch(() => {});
  const limite = setTimeout(effacer, 15_000);
  calcul.child.stdin?.on("error", () => {}); // le programme n'a pas tout lu
  calcul.child.stdin?.end(texte);
  try {
    const { stdout } = await calcul;
    return stdout.slice(0, 4000) || "Rien d'affiché : utilise console.log.";
  } catch (erreur) {
    const { code: sortie, stderr } = erreur as { code: unknown; stderr: string };
    if (sortie === 137) return "Arrêté : plus de dix secondes, ou trop de mémoire.";
    if (sortie === "ENOENT") return "Docker est introuvable : calcul impossible.";
    return `Le programme a échoué :\n${stderr.slice(-1500)}`;
  } finally {
    clearTimeout(limite);
  }
}

export const calculer = tool(
  async ({ fichier, code }, execution: Execution) => {
    const dossier = /^\/pieces\/(ORM-\d+)\//.exec(fichier)?.[1];
    if (!dossier) return "Chemin attendu : /pieces/ORM-0000/nom.csv.";
    verifierAcces(dossier, execution);
    const piece = await dossiers.readRaw(fichier).catch(() => null);
    if (!piece?.data) return `Pièce introuvable : ${fichier}.`;
    return executer(code, String(piece.data.content));
  },
  {
    name: "calculer",
    description: `Exécute un programme JavaScript sur une pièce, et rend ce
qu'il affiche avec console.log. La variable texte contient la pièce.
À utiliser pour compter, comparer ou chercher dans des mesures.`,
    schema: z.object({
      fichier: z.string().describe("Chemin : /pieces/ORM-0000/nom.csv"),
      code: z.string().describe("Module JavaScript, sans paquet à installer"),
    }),
  },
);

// node src/calcul.ts : trois essais sans modèle.
if (import.meta.main) {
  console.log(await executer("console.log(texte.length);", "ORM-2041"));
  console.log(await executer('await fetch("https://example.com");', ""));
  console.log(await executer("while (true);", ""));
}
