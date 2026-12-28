// Le graphe de l'équipe Météo : une commune et une date, un relevé en une phrase. Aucun modèle.
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { END, START, StateGraph, StateSchema } from "@langchain/langgraph";
import * as z from "zod";

const RELEVE = z.object({
  commune: z.string(), date: z.iso.date(),
  rafale: z.number(), // en km/h
  pluie: z.number(), // en mm
  orage: z.string().nullable(), // de quelle heure à quelle heure
});
const ETAT = new StateSchema({
  commune: z.string(),
  date: z.iso.date(),
  mesures: RELEVE.optional(),
  releve: z.string().optional(),
});

export const releve = new StateGraph(ETAT)
  .addNode("mesurer", async ({ commune, date }) => {
    const fichier = join(import.meta.dirname, "releves.json");
    const tous: z.infer<typeof RELEVE>[] = JSON.parse(await readFile(fichier, "utf8"));
    return { mesures: tous.find((r) => r.commune === commune && r.date === date) };
  })
  .addNode("resumer", ({ commune, date, mesures: m }) => {
    if (!m) return { releve: `${commune}, ${date} : aucun relevé.` };
    const orage = m.orage ? `orage ${m.orage}` : "pas d'orage";
    return { releve: `${commune}, ${date} : ${orage}, rafales à ${m.rafale} km/h, ${m.pluie} mm de pluie.` };
  })
  .addEdge(START, "mesurer")
  .addEdge("mesurer", "resumer")
  .addEdge("resumer", END)
  .compile();
