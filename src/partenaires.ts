// npm run partenaires : les outils du serveur, sans modèle ni agent.
import { outilsArtisans, reseau } from "./artisans.ts";

for (const outil of await outilsArtisans()) {
  console.log(outil.name, "|", outil.description);
  const demande = { metier: "parqueteur", commune: "Rochebrune" };
  console.log(await outil.invoke(demande));
}
await reseau.close();
