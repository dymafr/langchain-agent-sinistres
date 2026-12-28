import { test } from "node:test";
import assert from "node:assert/strict";
import { manques } from "../src/environnement.ts";

const secret = "a".repeat(64), base = "postgresql://agent:mot@base.ormelune.example:5432/ormelune";
const complet = {
  ANTHROPIC_API_KEY: secret, GOOGLE_API_KEY: secret, SESSION_SECRET: secret, ARTISANS_SECRET: secret,
  ARTISANS_URL: "https://artisans.example/mcp", BASE_URL: base, BASE_ECRITURE_URL: base, BASE_MEMOIRE_URL: base,
};

test("des réglages complets passent", () => assert.deepEqual(manques(complet), []));

test("un réglage absent, vide ou trop court est nommé", () => {
  assert.equal(manques({}).length, 8);
  assert.deepEqual(manques({ ...complet, SESSION_SECRET: "court", GOOGLE_API_KEY: "" }), ["GOOGLE_API_KEY", "SESSION_SECRET"]);
});

test("une adresse de développement ne passe pas en production", () => {
  for (const hote of ["127.0.0.1", "localhost", "0.0.0.0", "[::1]"]) {
    assert.deepEqual(manques({ ...complet, BASE_URL: `postgresql://a:b@${hote}:5432/ormelune` }), ["BASE_URL"], hote);
  }
  assert.deepEqual(manques({ ...complet, ARTISANS_URL: "http://artisans.example/mcp" }), ["ARTISANS_URL"]);
});
