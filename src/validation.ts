// L'agent propose une action, une personne la valide avant qu'elle parte.
import { humanInTheLoopMiddleware } from "langchain";

export const validation = humanInTheLoopMiddleware({
  interruptMode: "per_call", // une question par action
  interruptOn: {
    demander_piece: {
      allowedDecisions: ["approve", "edit", "reject"],
      description: "L'agent veut demander cette pièce à l'assuré.",
    },
  },
  // Ce que l'agent lit après une correction, avec l'action corrigée.
  editNotice: "Le gestionnaire a corrigé cette demande.",
});
