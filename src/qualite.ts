// npm run qualite origin/main : les consignes proposées valent-elles celles en service ?
import { execFileSync, spawnSync } from "node:child_process";
import { VERSION } from "./consignes.ts";

/** La version inscrite dans consignes.ts, lue comme un texte. */
export function versionDans(code: string) {
  const version = code.match(/VERSION = "(v\d+)"/)?.[1];
  if (!version) throw new Error("Aucune version dans ce fichier.");
  return version;
}

if (import.meta.main) {
  const branche = process.argv[2] ?? "origin/main"; // ce qui est en service
  const code = execFileSync(
    "git", ["show", `${branche}:src/consignes.ts`], { encoding: "utf8" },
  );
  const enService = versionDans(code);

  // Même numéro, autre texte : la version se comparerait à elle-même.
  const fichier = `consignes/${enService}.md`;
  const { status: change } = spawnSync(
    "git", ["diff", "--quiet", branche, "--", fichier],
  );
  if (change !== 0) throw new Error(`${fichier} a changé : créez une version.`);

  console.log(`En service : ${enService}. Proposée : ${VERSION}.\n`);

  const commande = `npm run --silent regressions ${enService} ${VERSION}`;
  const { status } = spawnSync(commande, { shell: true, stdio: "inherit" });
  process.exitCode = status ?? 1; // son verdict devient le nôtre
}
