import assert from "node:assert/strict";
import { once } from "node:events";
import { createServer } from "node:http";
import { after, test } from "node:test";

process.env.ARTISANS_SECRET = "secret-des-tests";
process.env.ANTHROPIC_API_KEY = "cle-des-tests";
process.env.ANTHROPIC_BASE_URL = "http://127.0.0.1:4302";
process.env.LANGSMITH_TRACING = "false";

// Un modèle factice : il pose toujours la même question, et compte ses appels.
let appels = 0;
const modele = createServer(async (requete, reponse) => {
  for await (const _ of requete);
  appels++;
  reponse.setHeader("content-type", "application/json");
  reponse.end(JSON.stringify({
    id: "msg_1", type: "message", role: "assistant", model: "claude-haiku-5-5",
    content: [{ type: "text", text: "Quelles dimensions ?" }],
    stop_reason: "end_turn", stop_sequence: null,
    usage: { input_tokens: 1, output_tokens: 1 },
  }));
}).listen(4302, "127.0.0.1");
await once(modele, "listening");

const { vitrier } = await import("../src/fourni/vitrier.ts");
if (!vitrier.listening) await once(vitrier, "listening");
after(() => { vitrier.close(); modele.close(); });
const { ecrireAuReparateur } = await import("../src/reparateur.ts");

test("Karim ne reprend pas la tâche de Claire, même avec son numéro", async () => {
  const { etat, tache } = await ecrireAuReparateur("Une vitre.", "c.dumont");
  assert.equal(etat, "TASK_STATE_INPUT_REQUIRED");
  assert.equal(appels, 1);

  await assert.rejects(
    ecrireAuReparateur("2 m sur 1 m.", "k.haddad", tache),
    /Task not found/,
  );
  assert.equal(appels, 1); // son message n'a pas atteint le modèle

  const suite = await ecrireAuReparateur("2 m sur 1 m.", "c.dumont", tache);
  assert.equal(suite.tache, tache);
  assert.equal(appels, 2);
});
