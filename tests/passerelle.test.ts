import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import { spawn, type ChildProcess } from "node:child_process";
import { join } from "node:path";

const RACINE = join(import.meta.dirname, "..");
const lancer = (port: number, env: Record<string, string>) => new Promise<ChildProcess>((resoudre, rejeter) => {
  const p = spawn(process.execPath, ["src/fourni/passerelle.ts"], { cwd: RACINE, env: { PATH: process.env.PATH, PORT: String(port), ...env } });
  p.stdout.on("data", (t) => /Agent chargé|src\/agent\.ts/.test(String(t)) && resoudre(p));
  p.on("exit", (code) => rejeter(new Error(`passerelle arrêtée, code ${code}`)));
});
const demander = async (port: number, corps: object, chemin = "lancer") => {
  const r = await fetch(`http://127.0.0.1:${port}/api/${chemin}`, { method: "POST", body: JSON.stringify(corps) });
  return { statut: r.status, conversation: r.headers.get("x-conversation"), lignes: (await r.text()).trim().split("\n").map((l) => JSON.parse(l)) };
};

let avecAgent: ChildProcess, sansAgent: ChildProcess;
before(async () => {
  avecAgent = await lancer(3411, { FICHIER_AGENT: join(RACINE, "tests/aides/agent-factice.ts") });
  sansAgent = await lancer(3412, { FICHIER_AGENT: join(RACINE, "tests/aides/sans-agent.ts") });
});
after(() => { avecAgent?.kill(); sansAgent?.kill(); });

test("la console s'ouvre et liste trois dossiers, avec leur plan", async () => {
  assert.equal((await fetch("http://127.0.0.1:3411/")).status, 200);
  const c: any = await (await fetch("http://127.0.0.1:3411/api/console")).json();
  assert.equal(c.dossiers.length, 3);
  for (const d of c.dossiers) assert.ok(c.plans[d.id].pieces.length > 4);
  assert.deepEqual(c.agent.outils, []);
  assert.equal(c.agent.memoire, false);
});

test("un dossier lancé rend le flux complet, dans l'ordre", async () => {
  const { lignes, conversation } = await demander(3411, { dossierId: "ORM-2041" });
  assert.equal(lignes[0].type, "execution.debut");
  const fin = lignes.at(-1);
  assert.deepEqual([fin.type, fin.statut], ["execution.fin", "termine"]);
  assert.ok(lignes.some((l) => l.type === "modele.fin"));
  for (const [i, l] of lignes.entries()) assert.ok(i === 0 || l.t >= lignes[i - 1].t);
  assert.match(conversation!, /^[0-9a-f-]{36}$/);
});

test("sans agent, la console le dit", async () => {
  const { lignes } = await demander(3412, { dossierId: "ORM-2041" });
  assert.equal(lignes.length, 1);
  assert.match(lignes[0].erreur, /src\/agent\.ts/);
});

test("un dossier inconnu ou une demande vide sont refusés", async () => {
  assert.equal((await demander(3411, { dossierId: "X" })).statut, 404);
  assert.equal((await demander(3411, { dossierId: "ORM-2041" }, "message")).statut, 400);
  assert.equal((await fetch("http://127.0.0.1:3411/%2e%2e%2fpackage.json")).status, 404);
});
