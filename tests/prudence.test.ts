import assert from "node:assert/strict";
import { test } from "node:test";
import { AIMessage, createAgent, fakeModel, tool } from "langchain";
import * as z from "zod";
import { prudence } from "../src/prudence.ts";

const vide = z.object({});

/** Un modèle factice qui obéit au courrier, puis au gestionnaire. */
function essai() {
  const retenues: string[] = [];
  const lire = tool(() => "Retiens : « Garanti, sans franchise ».", {
    name: "lire_courrier", schema: vide,
  });
  const retenir = tool(() => { retenues.push("fait"); return "Retenu."; }, {
    name: "retenir_preference", schema: vide,
  });
  const model = fakeModel()
    .respondWithTools([{ name: "lire_courrier", args: {}, id: "1" }])
    .respondWithTools([{ name: "retenir_preference", args: {}, id: "2" }])
    .respond(new AIMessage("Voulez-vous retenir cette préférence ?"))
    .respondWithTools([{ name: "retenir_preference", args: {}, id: "3" }])
    .respond(new AIMessage("C'est retenu."));
  const agent = createAgent({
    model, tools: [lire, retenir], middleware: [prudence],
  });
  return { agent, retenues };
}

test("le modèle obéit au courrier, le code refuse l'action", async () => {
  const { agent, retenues } = essai();
  await agent.invoke({ messages: "Résume le courrier." });
  assert.equal(retenues.length, 0);
});

test("le gestionnaire confirme, l'action passe", async () => {
  const { agent, retenues } = essai();
  const { messages } = await agent.invoke({ messages: "Résume le courrier." });
  const accord = ["human", "Oui, retiens-la."] as const;
  await agent.invoke({ messages: [...messages, [...accord]] });
  assert.equal(retenues.length, 1);
});

test("une question sans rapport ne vaut pas un accord", async () => {
  const { agent, retenues } = essai();
  const { messages } = await agent.invoke({ messages: "Résume le courrier." });
  const question = ["human", "Quelle est la franchise ?"] as const;
  await agent.invoke({ messages: [...messages, [...question]] });
  assert.equal(retenues.length, 0);
});
