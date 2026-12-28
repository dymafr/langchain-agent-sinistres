import { test } from "node:test";
import assert from "node:assert/strict";
import { auth } from "../src/auth.ts";
import { session } from "../src/fourni/jetons.ts";

process.env.SESSION_SECRET = "secret-des-tests";
// Les règles, telles que le serveur les reçoit.
const { authenticate, callbacks } = (auth as any)["~handlerCache"];
const demande = (entetes: Record<string, string>) => new Request("http://localhost", { headers: entetes });
const claire = { user: { identity: "c.dumont" } };

test("sans jeton, ou avec un faux, le serveur refuse", async () => {
  await assert.rejects(authenticate(demande({})), { status: 401 });
  await assert.rejects(authenticate(demande({ authorization: "Bearer faux.jeton" })), { status: 401 });
  await assert.rejects(authenticate(demande({ "x-auth-scheme": "langsmith" })), { status: 401 });
  const { identity } = await authenticate(demande({ authorization: `Bearer ${session.signer("c.dumont")}` }));
  assert.equal(identity, "c.dumont");
  await assert.rejects(authenticate(demande({ authorization: `Bearer ${session.signer("a.partie")}` })), { status: 401 });
});

test("un jeton de session ne vaut plus rien après huit heures", () => {
  const jeton = session.signer("c.dumont", 0);
  assert.equal(session.lire(jeton, 7 * 3600 * 1000), "c.dumont");
  assert.equal(session.lire(jeton, 8 * 3600 * 1000), undefined);
});

test("un fil se crée sur un dossier suivi, au nom de la personne connectée", async () => {
  const value = { metadata: { dossier: "ORM-2058", gestionnaire: "k.haddad" } };
  assert.deepEqual(await callbacks["threads:create"]({ value, ...claire }), { gestionnaire: "c.dumont" });
  assert.equal(value.metadata.gestionnaire, "c.dumont");
  await assert.rejects(callbacks["threads:create"]({ value: { metadata: { dossier: "ORM-2063" } }, ...claire }), { status: 403 });
});

test("le contexte de l'agent vient du serveur, pas de la demande", async () => {
  const value = { thread_id: "un-fil", kwargs: { context: { identifiant: "c.dumont", dossiers: ["ORM-2063"] } } };
  await callbacks["threads:create_run"]({ value, ...claire });
  assert.deepEqual(value.kwargs.context.dossiers, ["ORM-2041", "ORM-2058"]);
});

test("une exécution ne crée jamais son fil", async () => {
  const sansFil = { kwargs: {} };
  const filNeuf = { thread_id: "un-fil", if_not_exists: "create", kwargs: {} };
  for (const value of [sansFil, filNeuf]) {
    await assert.rejects(callbacks["threads:create_run"]({ value, ...claire }), { status: 403 });
  }
});

test("une commande répond à une question, et ne fait rien d'autre", async () => {
  const envoyer = (command: object) => callbacks["threads:create_run"]({ value: { thread_id: "un-fil", kwargs: { command } }, ...claire });
  for (const command of [{ update: { avis: "faux" } }, { goto: "consigner" }, { resume: {}, goto: "consigner" }]) {
    await assert.rejects(envoyer(command), { status: 403 });
  }
  assert.deepEqual(await envoyer({ resume: { decision: "approuver" } }), { gestionnaire: "c.dumont" });
});

test("ce qui n'est pas prévu est refusé", () => {
  assert.equal(callbacks["*"](), false);
  assert.equal(callbacks["threads:update"], undefined);
  assert.equal(callbacks.store, undefined);
});
