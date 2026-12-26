// Ce qui tient l'agent debout : limites, modèle de repli, nouveaux essais.
import {
  modelCallLimitMiddleware, modelFallbackMiddleware,
  toolCallLimitMiddleware, toolRetryMiddleware,
} from "langchain";
import { PanneBase } from "./base.ts";
import { repli } from "./modele.ts";

export const robustesse = [
  modelCallLimitMiddleware({ runLimit: 10, exitBehavior: "error" }),
  toolCallLimitMiddleware({ toolName: "demander_piece", runLimit: 3 }),
  modelFallbackMiddleware(repli),
  // En dernier : au plus près des outils, il reçoit leurs erreurs intactes.
  toolRetryMiddleware({
    retryOn: [PanneBase],
    onFailure: (erreur) => erreur.message,
    initialDelayMs: 500,
  }),
];
