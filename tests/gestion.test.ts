import assert from "node:assert/strict";
import { once } from "node:events";
import { createServer } from "node:http";
import { after, beforeEach, mock, test } from "node:test";

const ADRESSE = "http://127.0.0.1:2028/dossiers?jeton=jeton-des-tests";
process.env.GESTION_WEBHOOK = ADRESSE;
process.env.SESSION_SECRET = "secret-des-tests";
process.env.AGENT_SERVER_URL = "http://127.0.0.1:2029";

// Un faux serveur d'agents : il rend les fils préparés par le test.
let fils: any[] = [];
let lectures = 0;
const faux = createServer((requete, reponse) => {
  lectures += 1;
  const fil = fils.find((f) => requete.url!.endsWith(f.thread_id));
  // Tous les fils sont à Claire : la recherche de Karim ne rend rien.
  const [contenu] = requete.headers.authorization!.replace("Bearer ", "").split(".");
  const claire = Buffer.from(contenu!, "base64url").toString().includes("c.dumont");
  const corps = requete.url === "/threads/search" ? (claire ? fils : []) : fil;
  reponse.writeHead(corps ? 200 : 404, { "content-type": "application/json" });
  reponse.end(JSON.stringify(corps ?? {}));
}).listen(2029, "127.0.0.1");
await once(faux, "listening");

const { gestion, rattraper } = await import("../src/gestion.ts");
const { auth } = await import("../src/auth.ts");
gestion.listen(2028, "127.0.0.1");
await once(gestion, "listening");
after(() => { gestion.close(); faux.close(); });

const lignes: string[] = [];
mock.method(console, "log", (ligne: string) => { lignes.push(ligne); });
beforeEach(() => { lignes.length = 0; lectures = 0; });

const fil = (dossier: string, minute: number, suite: object = {}) => ({
  thread_id: `fil-${dossier}`, metadata: { dossier }, status: "idle",
  interrupts: {}, updated_at: `2026-12-28T08:0${minute}:00.000Z`, ...suite,
});
const attente = (value: object) => (
  { status: "interrupted", interrupts: { tache: [{ id: "q", value }] } });

/** Ce que le serveur d'agents envoie, puis le temps de relire le fil. */
async function prevenir(dossier: string, suite = {}, adresse = ADRESSE) {
  const message = { thread_id: `fil-${dossier}`, status: "success",
    kwargs: { context: { identifiant: "c.dumont" } }, ...suite };
  const { status } = await fetch(adresse, { method: "POST", body: JSON.stringify(message) });
  await new Promise((r) => setTimeout(r, 150));
  return status;
}

test("sans le bon jeton, le message n'est pas lu", async () => {
  fils = [fil("ORM-1", 1)];
  assert.equal(await prevenir("ORM-1", {}, "http://127.0.0.1:2028/dossiers"), 401);
  assert.equal(await prevenir("ORM-1", {}, `${ADRESSE}x`), 401);
  assert.equal(lectures, 0);
});

test("le statut vient du fil, pas du message", async () => {
  fils = [fil("ORM-2", 1, attente({ piece: "Devis" }))];
  assert.equal(await prevenir("ORM-2"), 204);
  fils = [fil("ORM-2", 2, attente({ montant: 1506 }))];
  await prevenir("ORM-2", { status: "error", values: { avis: "faux" } });
  assert.deepEqual(lignes, ["ORM-2 : attend la pièce Devis", "ORM-2 : attend un accord"]);
});

test("un message reçu deux fois, ou en retard, ne change rien", async () => {
  fils = [fil("ORM-3", 5)];
  await prevenir("ORM-3");
  await prevenir("ORM-3");
  fils = [fil("ORM-3", 4, { status: "busy" })];
  await prevenir("ORM-3");
  assert.deepEqual(lignes, ["ORM-3 : instruit"]);
});

test("un message perdu se rattrape", async () => {
  fils = [fil("ORM-4", 1), fil("ORM-5", 1, attente({ montant: 1506 }))];
  await rattraper();
  assert.deepEqual(lignes, ["ORM-4 : instruit", "ORM-5 : attend un accord"]);
});

test("un message illisible, ou un fil introuvable, n'arrête rien", async () => {
  const erreurs = mock.method(console, "error", () => {});
  const { status } = await fetch(ADRESSE, { method: "POST", body: "pas du JSON" });
  assert.equal(status, 400);
  fils = [];
  assert.equal(await prevenir("ORM-6"), 204);
  assert.equal(erreurs.mock.callCount(), 1);
  fils = [fil("ORM-6", 1)];
  await prevenir("ORM-6");
  assert.deepEqual(lignes, ["ORM-6 : instruit"]);
});

test("le serveur d'agents n'écrit à aucune autre adresse", async () => {
  const { callbacks } = (auth as any)["~handlerCache"];
  const lancer = (webhook?: string) => callbacks["threads:create_run"]({
    value: { thread_id: "un-fil", kwargs: { webhook } }, user: { identity: "c.dumont" },
  });
  for (const ailleurs of ["http://127.0.0.1:9000/", "/threads", `${ADRESSE}x`]) {
    await assert.rejects(lancer(ailleurs), { status: 403 });
  }
  assert.deepEqual(await lancer(ADRESSE), { gestionnaire: "c.dumont" });
  assert.deepEqual(await lancer(), { gestionnaire: "c.dumont" });
});
