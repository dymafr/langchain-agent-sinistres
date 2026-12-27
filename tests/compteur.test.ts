import assert from "node:assert/strict";
import { test } from "node:test";
import { AIMessage, createAgent, fakeModel, tool } from "langchain";
import * as z from "zod";
import { mesurer } from "../src/compteur.ts";

const reponse = (texte: string, lus: number) => new AIMessage({
  content: texte,
  response_metadata: { model: "claude-haiku-5-5" },
  usage_metadata: { input_tokens: lus, output_tokens: 10, total_tokens: lus + 10 },
});

test("les appels d'un agent appelé par un autre comptent aussi", async () => {
  const second = createAgent({
    model: fakeModel().respond(reponse("150 €", 100)), tools: [],
  });
  const demander = tool(async () => {
    const { messages } = await second.invoke({ messages: "Sa franchise ?" });
    return messages.at(-1)!.text;
  }, { name: "demander", schema: z.object({}) });
  const premier = createAgent({
    model: fakeModel()
      .respondWithTools([{ name: "demander", args: {}, id: "1" }])
      .respond(reponse("Sa franchise est de 150 €.", 200)),
    tools: [demander],
  });
  const mesure = await mesurer((callbacks) =>
    premier.invoke({ messages: "Sa franchise ?" }, { callbacks }));
  assert.equal(mesure.appels, 3);
  assert.equal(mesure.lus, 300);
  assert.equal(mesure.ecrits, 20);
});
