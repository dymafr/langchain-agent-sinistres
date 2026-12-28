import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";

const JOUER = `const { sante } = await import("./src/sante.ts");
console.log(JSON.stringify(await sante.invoke({ muettes: [] })));`;
const jouer = (env: Record<string, string>) => JSON.parse(execFileSync(
  process.execPath, ["--input-type=module", "-e", JOUER],
  { env: { ...process.env, ...env }, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] },
)).muettes;

test("les trois bases répondent", () => assert.deepEqual(jouer({}), []));

test("une base injoignable, ou un mauvais mot de passe, est nommée", () => {
  assert.deepEqual(jouer({ BASE_URL: "postgresql://agent_lecture:lecture@127.0.0.1:5999/ormelune" }), ["lecture"]);
  assert.deepEqual(jouer({ BASE_ECRITURE_URL: "postgresql://agent_ecriture:faux@127.0.0.1:5432/ormelune" }), ["écriture"]);
});
