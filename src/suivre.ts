// Suivre un long travail : le plan quand il change, et chaque outil appelé.
import { AIMessage } from "langchain";
import type { Contexte } from "./contexte.ts";
import type { expert } from "./expert.ts";

const SIGNES = { completed: "✓", in_progress: "▶", pending: "·" };

/** Donne la mission à l'agent, montre son travail, et rend l'état final. */
export async function suivre(
  agent: typeof expert, mission: string, context: Contexte,
) {
  const flux = await agent.stream(
    { messages: [{ role: "user", content: mission }] },
    { context, streamMode: ["updates", "values"] },
  );
  let final;
  for await (const [mode, morceau] of flux) {
    if (mode === "values") {
      final = morceau; // le dernier est l'état final
      continue;
    }
    const reponse = morceau.model_request?.messages?.at(-1);
    const appels = AIMessage.isInstance(reponse) && reponse.tool_calls;
    for (const { name, args } of appels || []) {
      if (name === "write_todos") continue; // montré juste après
      console.log(`→ ${name}`, Object.values(args)[0]);
    }
    for (const { content, status } of morceau.tools?.todos ?? []) {
      console.log(SIGNES[status], content);
    }
  }
  return final;
}
