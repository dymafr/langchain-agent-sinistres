// npm run verifier : tout est-il prêt ? Aucune valeur de clé n'est affichée.
import { existsSync } from "node:fs";
import { join } from "node:path";
import { createServer } from "node:net";

const RACINE = join(import.meta.dirname, "../..");
const PORT = Number(process.env.PORT ?? 3000);
const CLES = { ANTHROPIC_API_KEY: "Anthropic" };

const node = Number(process.versions.node.split(".")[0]);
const cles = Object.entries(CLES).filter(([nom]) => process.env[nom]);
const portLibre = await new Promise<boolean>((resoudre) => {
  const essai = createServer().once("error", () => resoudre(false));
  essai.listen(PORT, "127.0.0.1", () => essai.close(() => resoudre(true)));
});

const lignes: [boolean, string, string][] = [
  [node >= 26, `Node.js ${process.versions.node}`, "Installez Node.js 26 ou plus récent."],
  [existsSync(join(RACINE, "node_modules/langchain")), "Paquets installés", "Lancez npm install."],
  [existsSync(join(RACINE, ".env")), "Fichier .env présent", "Copiez .env.example vers .env."],
  [cles.length > 0, `Clé d'API trouvée : ${cles.map(([, nom]) => nom).join(", ")}`, "Ajoutez votre clé d'API dans .env."],
  [portLibre, `Port ${PORT} libre`, `Le port ${PORT} est déjà pris : la console tourne peut-être déjà.`],
];
for (const [bon, oui, non] of lignes) console.log(bon ? `✓ ${oui}` : `✗ ${non}`);
process.exitCode = lignes.every(([bon]) => bon) ? 0 : 1;
