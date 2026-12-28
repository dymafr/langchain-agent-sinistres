import { test } from "node:test";
import assert from "node:assert/strict";
import { alerte } from "../src/surveiller.ts";

const MINUTES = 60_000;
const JOURS = 24 * 60 * MINUTES;

test("un dossier terminé, ou qui avance, ne signale rien", () => {
  assert.equal(alerte("idle", undefined, 90 * JOURS), undefined);
  assert.equal(alerte("busy", undefined, 2 * MINUTES), undefined);
});

test("une erreur, ou un calcul sans fin, se signale", () => {
  assert.match(alerte("error", undefined, 0)!, /erreur/);
  assert.match(alerte("busy", undefined, 20 * MINUTES)!, /20 minutes/);
});

test("un accord se signale après trois jours, une pièce après quinze", () => {
  assert.equal(alerte("interrupted", "accord", 2 * JOURS), undefined);
  assert.match(alerte("interrupted", "accord", 4 * JOURS)!, /accord depuis 4/);
  assert.equal(alerte("interrupted", "piece", 4 * JOURS), undefined);
  assert.match(alerte("interrupted", "piece", 16 * JOURS)!, /pièce depuis 16/);
});
