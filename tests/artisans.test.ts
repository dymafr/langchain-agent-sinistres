import assert from "node:assert/strict";
import { once } from "node:events";
import { test } from "node:test";
import { outilsArtisans, reseau } from "../src/artisans.ts";
import { lireJeton, signer } from "../src/fourni/jetons.ts";

process.env.ARTISANS_SECRET = "secret-des-tests";

test("sans le partenaire, l'agent garde ses autres outils", async () => {
  assert.deepEqual(await outilsArtisans("c.dumont"), []);
  await reseau.close();
});

test("un jeton faux ou périmé est refusé", () => {
  const jeton = signer("c.dumont", 0);
  assert.equal(lireJeton(jeton, 1000), "c.dumont");
  assert.equal(lireJeton(jeton, 5 * 60 * 1000), undefined);
  assert.equal(lireJeton(`${jeton}x`, 1000), undefined);
});

test("chaque gestionnaire ne voit que ses rendez-vous", async () => {
  const { partenaire } = await import("../src/fourni/partenaire.ts");
  await once(partenaire, "listening");
  const sansJeton = await fetch("http://127.0.0.1:4100/mcp");
  assert.equal(sansJeton.status, 401);

  const lire = async (identifiant: string) => {
    const outils = await outilsArtisans(identifiant);
    const outil = outils.find((o) => o.name.endsWith("mes_rendez_vous"));
    return String(await outil?.invoke({}));
  };
  assert.match(await lire("c.dumont"), /ORM-2058/);
  assert.doesNotMatch(await lire("k.haddad"), /ORM-2058/);
  await reseau.close();
  partenaire.close();
});
