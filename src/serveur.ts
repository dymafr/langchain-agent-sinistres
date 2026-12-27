// Le serveur d'agents, vu de notre application.
import { Client } from "@langchain/langgraph-sdk";

/** Un client au nom d'un gestionnaire : son jeton part avec chaque demande. */
export const clientDe = (jeton: string) => new Client({
  apiUrl: process.env.AGENT_SERVER_URL ?? "http://localhost:2024",
  defaultHeaders: { authorization: `Bearer ${jeton}` },
});

type Demande = {
  input?: Record<string, unknown>; // un message
  command?: { resume: unknown }; // ou la réponse à une question
};

/** Lance l'agent sur un fil, et rend son flux. */
export async function* suivre(
  client: Client, fil: string, dossier: string, demande: Demande,
) {
  await client.threads.create({
    threadId: fil,
    ifExists: "do_nothing", // le fil d'une conversation déjà commencée
    metadata: { dossier }, // le serveur ajoute le gestionnaire
  });
  const flux = client.runs.stream(fil, "agent", {
    ...demande,
    streamMode: ["messages-tuple", "tools", "updates", "values", "custom"],
    streamSubgraphs: true,
    onDisconnect: "continue", // l'écran se ferme, l'agent finit
    multitaskStrategy: "enqueue", // un second message attend le premier
  });
  for await (const { event, data } of flux) {
    if (event === "error") {
      throw Object.assign(new Error(data.message), { name: data.error });
    }
    const [mode, ...espace] = event.split("|");
    yield [espace, mode, data] as const; // la forme de agent.stream
  }
}

/** Sa dernière conversation sur un dossier, si elle existe. */
export async function retrouver(client: Client, dossier: string) {
  const fils = await client.threads.search({
    metadata: { dossier, graph_id: "agent" }, // pas l'instruction
    sortBy: "updated_at", sortOrder: "desc", limit: 1,
  });
  return fils.at(0);
}
