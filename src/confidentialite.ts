// Ce que le modèle n'a pas besoin de lire : coordonnées, IBAN, carte.
import { piiMiddleware } from "langchain";

export const IBAN = /\bFR\d{2}(?:\s?[0-9A-Z]{4}){5}\s?[0-9A-Z]{3}\b/g;
export const TELEPHONE = /(?:\+33\s?|\b0)[1-9](?:[\s.-]?\d{2}){4}\b/g;

const partout = { applyToToolResults: true };

export const confidentialite = [
  // L'IBAN d'abord : il contient des suites de chiffres.
  piiMiddleware("iban", { detector: IBAN, strategy: "mask", ...partout }),
  piiMiddleware("credit_card", { strategy: "block" }),
  piiMiddleware("telephone", { detector: TELEPHONE, ...partout }),
  piiMiddleware("email", partout),
];
