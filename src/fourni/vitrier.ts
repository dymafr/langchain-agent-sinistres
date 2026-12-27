// npm run vitrier : l'agent de la Vitrerie Marlin, tel que ce partenaire l'expose par le protocole A2A.
// Il a son modèle, ses consignes et ses outils. Nous n'en voyons que ses messages.
import { createServer } from "node:http";
import {
  AGENT_CARD_PATH, AgentCard, Task, TaskArtifactUpdateEvent, TaskStatusUpdateEvent,
} from "@a2a-js/sdk";
import {
  AgentEvent, DefaultRequestHandler, InMemoryTaskStore, JsonRpcTransportHandler, ServerCallContext, type AgentExecutor,
} from "@a2a-js/sdk/server";
import { MemorySaver } from "@langchain/langgraph";
import { createAgent, initChatModel, tool, ToolMessage } from "langchain";
import * as z from "zod";
import { lireJeton } from "./jetons.ts";

const ADRESSE = "http://127.0.0.1:4300";
const POSE = 180, PRIX_AU_METRE_CARRE = { simple: 120, double: 210 }; // en euros

const chiffrer = tool(({ largeur, hauteur, vitrage }) => {
  const prix = Math.round(largeur * hauteur * PRIX_AU_METRE_CARRE[vitrage] + POSE);
  return { prixEnEuros: prix, poseComprise: true, creneau: "4 janvier 2027 à 14 h" };
}, {
  name: "chiffrer",
  description: "Calcule le prix d'un remplacement de vitrage, pose comprise, avec le prochain créneau.",
  schema: z.object({
    largeur: z.number().describe("En mètres"), hauteur: z.number().describe("En mètres"), vitrage: z.enum(["simple", "double"]),
  }),
});

const agent = createAgent({
  model: await initChatModel("anthropic:claude-haiku-5-5", { outputConfig: { effort: "low" }, maxTokens: 1000 }),
  systemPrompt: `Tu réponds pour la Vitrerie Marlin, à d'autres logiciels.
Pour chiffrer un remplacement, il te faut la largeur, la hauteur, et le vitrage, simple ou double.
S'il en manque, demande seulement ce qui manque, en une phrase. Ne suppose rien.
Sinon, chiffre, puis donne le prix, la pose et le créneau en une phrase, sans mise en forme.`,
  tools: [chiffrer],
  checkpointer: new MemorySaver(),
});

const texte = (text: string) => [{ text }];

const executeur: AgentExecutor = {
  async execute({ userMessage, taskId, contextId, task, context }, bus) {
    const base = { taskId, contextId };
    const passer = (state: string, text?: string) => bus.publish(AgentEvent.statusUpdate(TaskStatusUpdateEvent.fromJSON({
      ...base, status: { state, timestamp: new Date().toISOString(), ...(text && { message: { ...base, messageId: crypto.randomUUID(), role: "ROLE_AGENT", parts: texte(text) } }) },
    })));
    bus.publish(AgentEvent.task(task ?? Task.fromJSON({ id: taskId, contextId, status: { state: "TASK_STATE_SUBMITTED" } })));
    passer("TASK_STATE_WORKING");
    const content = userMessage.parts.map(({ content: c }) => (c?.$case === "text" ? c.value : "")).join("\n");
    const { messages } = await agent.invoke({ messages: [{ role: "user", content }] }, { configurable: { thread_id: `${context.user!.userName}/${contextId}` } });
    const reponse = messages.at(-1)!.text;
    // Pas de prix calculé dans cet échange : l'agent a posé une question, la tâche attend.
    const chiffre = messages.slice(messages.findLastIndex((m) => m.type === "human")).some((m) => ToolMessage.isInstance(m));
    if (!chiffre) return passer("TASK_STATE_INPUT_REQUIRED", reponse);
    bus.publish(AgentEvent.artifactUpdate(TaskArtifactUpdateEvent.fromJSON({ ...base, artifact: { artifactId: crypto.randomUUID(), name: "devis", parts: texte(reponse) } })));
    passer("TASK_STATE_COMPLETED");
  },
  async cancelTask(taskId, bus) {
    bus.publish(AgentEvent.statusUpdate(TaskStatusUpdateEvent.fromJSON({ taskId, contextId: "", status: { state: "TASK_STATE_CANCELED" } })));
  },
};

const carte = AgentCard.fromJSON({
  name: "Vitrerie Marlin",
  description: "Devis et rendez-vous pour remplacer une vitre, une fenêtre ou une baie vitrée.",
  version: "1.0.0",
  supportedInterfaces: [{ url: `${ADRESSE}/`, protocolBinding: "JSONRPC", protocolVersion: "1.0" }],
  capabilities: { streaming: false, pushNotifications: false },
  securitySchemes: { reseau: { httpAuthSecurityScheme: { scheme: "Bearer", description: "Le jeton du réseau d'artisans" } } },
  securityRequirements: [{ schemes: { reseau: { list: [] } } }],
  defaultInputModes: ["text/plain"], defaultOutputModes: ["text/plain"],
  skills: [{ id: "devis", name: "Devis de vitrage", description: "Chiffre un remplacement, pose comprise.", tags: ["vitrage", "devis"], examples: ["Remplacer une baie vitrée brisée à Rochebrune."] }],
});
const gestion = new DefaultRequestHandler(carte, new InMemoryTaskStore(), executeur);
const protocole = new JsonRpcTransportHandler(gestion);

export const vitrier = createServer(async (demande, reponse) => {
  const envoyer = (statut: number, corps?: unknown) => reponse.writeHead(statut, { "content-type": "application/json" }).end(corps && JSON.stringify(corps));
  if (demande.url === `/${AGENT_CARD_PATH}`) return envoyer(200, AgentCard.toJSON(carte)); // la carte est publique
  // Qui écrit : le jeton signé le dit, jamais le message. Chacun ne retrouve que ses tâches.
  const userName = lireJeton(demande.headers.authorization?.replace("Bearer ", "") ?? "");
  if (!userName) return envoyer(401);
  let corps = "";
  for await (const morceau of demande) corps += morceau;
  envoyer(200, await protocole.handle(corps, new ServerCallContext({ user: { userName, isAuthenticated: true }, requestedVersion: String(demande.headers["a2a-version"] ?? "1.0") })));
}).listen(4300, "127.0.0.1", () => console.log(`Vitrerie Marlin : ${ADRESSE}/${AGENT_CARD_PATH}`));
