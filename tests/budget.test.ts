import { test } from "node:test";
import assert from "node:assert/strict";
import { AIMessage, createAgent, fakeModel, tool } from "langchain";
import * as z from "zod";
import { budget } from "../src/budget.ts";

const usage_metadata = {
  input_tokens: 900, output_tokens: 100, total_tokens: 1000,
};
const lire = tool(async () => "Lu.", { name: "lire", schema: z.object({}) });

// Un faux modèle : il demande un outil, puis il répond.
async function derniereReponse(maximum: number) {
  const tool_calls = [{ name: "lire", args: {}, id: "1" }];
  const model = fakeModel()
    .respond(new AIMessage({ content: "", tool_calls, usage_metadata }))
    .respond(new AIMessage({ content: "Fini.", usage_metadata }));
  const agent = createAgent({
    model, tools: [lire], middleware: [budget({ maximum })],
  });
  const { messages } = await agent.invoke({ messages: "Lis le dossier." });
  return messages.at(-1)!.text;
}

test("sous le plafond, l'agent finit son travail", async () => {
  assert.equal(await derniereReponse(1500), "Fini.");
});

test("au plafond, l'agent s'arrête avant l'appel suivant", async () => {
  assert.match(await derniereReponse(1000), /plafond de jetons/);
});
