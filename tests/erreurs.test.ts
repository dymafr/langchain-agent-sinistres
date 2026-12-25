import { test } from "node:test";
import assert from "node:assert/strict";
import { expliquer } from "../src/fourni/erreurs.ts";

test("chaque erreur courante donne une phrase en français", () => {
  const cas: [object, RegExp][] = [
    [{ message: "Anthropic API key not found" }, /manque une clé/],
    [{ status: 401, message: "401 invalid x-api-key" }, /refuse la clé/],
    [{ status: 404, message: "404 model: claude-inconnu" }, /n'existe pas/],
    [{ status: 402, message: "402 There is an issue with your billing." }, /crédit est épuisé/],
    [{ status: 400, message: "400 You have reached your specified API usage limits." }, /limite de dépense/],
    [{ status: 429, message: "429 rate limit" }, /patientez/],
    [{ status: 529, message: "529 overloaded" }, /Réessayez/],
    [{ message: "Unable to import @langchain/ollama. Please install with `npm install @langchain/ollama`" }, /npm install @langchain\/ollama\.$/],
    [{ message: "fetch failed" }, /est-il lancé/],
  ];
  for (const [erreur, attendu] of cas) assert.match(expliquer(erreur), attendu);
});
