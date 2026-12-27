// npm run oublier ORM-2041/3fa1c2d4 : efface tous les points d'un fil.
import { points } from "./points.ts";

const [fil] = process.argv.slice(2);
if (!fil) throw new Error("Donnez le nom du fil.");
await points.deleteThread(fil);
console.log(`${fil} : points effacés.`);
