// Un plafond de jetons par demande, à brancher sur n'importe quel agent.
import { AIMessage, createMiddleware } from "langchain";
import * as z from "zod";

const ARRET = `J'ai atteint le plafond de jetons prévu pour une demande.
Découpez votre demande, ou continuez à la main.`;

export const budget = ({ maximum }: { maximum: number }) =>
  createMiddleware({
    name: "Budget",
    // Le tiret bas garde ce champ hors du résultat de l'agent.
    stateSchema: z.object({ _jetons: z.number().default(0) }),

    beforeAgent: () => ({ _jetons: 0 }),

    beforeModel: {
      canJumpTo: ["end"],
      hook: ({ _jetons }) => {
        if (_jetons < maximum) return;
        return { messages: [new AIMessage(ARRET)], jumpTo: "end" };
      },
    },

    afterModel: ({ messages, _jetons }) => {
      const reponse = messages.at(-1);
      if (!AIMessage.isInstance(reponse)) return;
      const jetons = reponse.usage_metadata?.total_tokens ?? 0;
      return { _jetons: _jetons + jetons };
    },
  });
