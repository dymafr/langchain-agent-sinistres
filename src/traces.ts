// Ce que LangSmith reçoit de chaque demande : des étiquettes, et un texte masqué.
import { LangChainTracer } from "@langchain/core/tracers/tracer_langchain";
import { Client } from "langsmith";
import { createAnonymizer } from "langsmith/anonymizer";
import projet from "../package.json" with { type: "json" };
import type { Contexte } from "./contexte.ts";

export const masquer = createAnonymizer([
  { pattern: /[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g, replace: "[e-mail]" },
  { pattern: /(?:\+33\s?|\b0)[1-9](?:[\s.-]?\d{2}){4}\b/g, replace: "[téléphone]" },
  { pattern: /\bFR\d{2}(?:\s?[\dA-Z]{4}){5}\s?[\dA-Z]{3}\b/g, replace: "[IBAN]" },
], { maxDepth: 24 });
const client = new Client({ anonymizer: masquer });

export function reglagesDeTrace(dossier: string, contexte: Contexte) {
  const actif = process.env.LANGSMITH_TRACING === "true";
  return {
    runName: "agent-sinistres",
    tags: ["console"],
    metadata: {
      dossier,
      gestionnaire: contexte.identifiant,
      version: projet.version,
    },
    callbacks: actif ? [new LangChainTracer({ client })] : [],
  };
}
