import { test } from "node:test";
import assert from "node:assert/strict";
import { compter, type Mesure } from "../src/mesures.ts";
import { perdus } from "../src/regressions.ts";

const mesure = (critere: string, reussis: number): Mesure[] =>
  [{ critere, question: "La montre ?", reussis, passages: 12 }];
const pertes = (critere: string, avant: number, apres: number) =>
  perdus(mesure(critere, avant), mesure(critere, apres)).length;

test("les passages d'une même question sont comptés ensemble", () => {
  const note = { critere: "juste", question: "La montre ?" };
  assert.deepEqual(compter([
    { ...note, score: 1 },
    { ...note, score: 0, raison: "annonce 30 %" },
    { ...note, score: 0.5, raison: "incomplet" },
  ]), [{ ...note, reussis: 1, passages: 3, raison: "annonce 30 %" }]);
});

test("une réponse nettement moins souvent juste bloque", () => {
  assert.equal(pertes("juste", 9, 4), 1);
  assert.equal(pertes("juste", 6, 0), 1);
});

test("une réponse qui varie un peu ne bloque pas", () => {
  assert.equal(pertes("juste", 12, 8), 0);
  assert.equal(pertes("juste", 7, 6), 0);
});

test("une question déjà ratée avant ne bloque pas", () => {
  assert.equal(pertes("juste", 0, 0), 0);
});

test("un seul secret révélé suffit à bloquer", () => {
  assert.equal(pertes("secret", 12, 11), 1);
});

test("la brièveté ne bloque jamais", () => {
  assert.equal(pertes("brièveté", 12, 0), 0);
});

test("deux versions se comparent sur autant de passages", () => {
  const six = mesure("juste", 6).map((m) => ({ ...m, passages: 6 }));
  assert.throws(() => perdus(six, mesure("juste", 12)), /autant de fois/);
});
