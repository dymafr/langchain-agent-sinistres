// npm run partenaires : les outils du serveur, au nom de deux gestionnaires.
import { outilsArtisans, reseau } from "./artisans.ts";

for (const identifiant of ["c.dumont", "k.haddad"]) {
  const outils = await outilsArtisans(identifiant);
  const mesRendezVous = outils.find((o) =>
    o.name === "artisans_mes_rendez_vous");
  console.log(identifiant, "|", await mesRendezVous?.invoke({}));
}
await reseau.close();
