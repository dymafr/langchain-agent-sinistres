// npm run recevoir <fil> 690 0 : le devis est arrivé. Son coût, la vétusté.
import { traiter } from "./repondre.ts";

const [fil = "", cout, vetuste = 0] = process.argv.slice(2);
await traiter(fil, { cout: Number(cout), vetuste: Number(vetuste) });
