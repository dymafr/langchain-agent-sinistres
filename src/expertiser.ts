// npm run expertiser : confie un dossier à l'expert, qui range son rapport.
import { contexteDe } from "./contexte.ts";
import { expert } from "./expert.ts";
import { suivre } from "./suivre.ts";

const mission = "Rédige le rapport d'expertise du dossier ORM-2041.";
const fin = await suivre(expert, mission, await contexteDe("c.dumont"));
console.log(fin?.messages.at(-1)?.text);
