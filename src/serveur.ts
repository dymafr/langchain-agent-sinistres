// Le serveur d'agents, vu de notre application.
import { Client } from "@langchain/langgraph-sdk";
import type { Contexte } from "./contexte.ts";

export const client = new Client({
  apiUrl: process.env.AGENT_SERVER_URL ?? "http://localhost:2024",
});

type Demande = {
  input?: Record<string, unknown>; // un message
  command?: { resume: unknown }; // ou la réponse à une question
  context: Contexte;
};

/** Lance l'agent sur un fil, et rend son flux. */
export async function* suivre(fil: string, dossier: string, demande: Demande) {
  await client.threads.create({
    threadId: fil,
    ifExists: "do_nothing", // le fil d'une conversation déjà commencée
    metadata: { dossier, gestionnaire: demande.context.identifiant },
  });
  const flux = client.runs.stream(fil, "agent", {
    ...demande,
    streamMode: ["messages-tuple", "tools", "updates", "values", "custom"],
    streamSubgraphs: true,
    onDisconnect: "continue", // l'écran se ferme, l'agent finit
  });
  for await (const { event, data } of flux) {
    if (event === "error") {
      throw Object.assign(new Error(data.message), { name: data.error });
    }
    const [mode, ...espace] = event.split("|");
    yield [espace, mode, data] as const; // la forme de agent.stream
  }
}

/** Le dernier fil d'un gestionnaire sur un dossier, s'il existe. */
export async function retrouver(dossier: string, gestionnaire: string) {
  const fils = await client.threads.search({
    metadata: { dossier, gestionnaire },
    sortBy: "updated_at", sortOrder: "desc", limit: 1,
  });
  return fils.at(0);
}
