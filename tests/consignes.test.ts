import { test } from "node:test";
import assert from "node:assert/strict";
import { situation } from "../src/consignes.ts";

test("l'agent connaît la date du jour", () => {
  const midi = new Date("2026-12-26T11:00:00Z");
  assert.match(situation(midi, "Claire Dumont"), /Nous sommes le 26 décembre 2026\./);
});

test("le jour change à minuit, heure de Paris", () => {
  const minuitPasse = new Date("2026-12-26T23:30:00Z");
  assert.match(situation(minuitPasse, "Claire Dumont"), /Nous sommes le 27 décembre 2026\./);
});
