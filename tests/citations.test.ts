import assert from "node:assert/strict";
import { test } from "node:test";
import { ToolMessage } from "langchain";
import { verifierCitations } from "../src/citations.ts";

const parquet = { numero: "3.4", titre: "Les sols", texte: "À l'identique." };
const lecture = new ToolMessage({
  name: "chercher_clause", tool_call_id: "1",
  content: "Article 3.4", artifact: [parquet],
});

test("un article lu, puis cité, est rendu avec son texte", () => {
  const reponse = "Oui, sur la surface touchée (article 3.4).";
  const { articles, inconnus } = verifierCitations(reponse, [lecture]);
  assert.deepEqual(articles, [parquet]);
  assert.deepEqual(inconnus, []);
});

test("un article jamais lu est signalé", () => {
  const { inconnus } = verifierCitations("Selon l'article 9.9.", [lecture]);
  assert.deepEqual(inconnus, ["9.9"]);
});
