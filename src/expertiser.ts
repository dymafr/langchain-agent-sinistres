// npm run expertiser : confie un dossier à l'expert, qui range son rapport.
// Une autre mission : npm run expertiser -- "Quelle est la franchise…"
import { contexteDe } from "./contexte.ts";
import { expert } from "./expert.ts";
import { suivre } from "./suivre.ts";

const mission = process.argv[2]
  ?? "Rédige le rapport d'expertise du dossier ORM-2041.";
const fin = await suivre(expert, mission, await contexteDe("c.dumont"));
console.log(fin?.messages.at(-1)?.text);
