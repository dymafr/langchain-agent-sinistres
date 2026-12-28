// npm run confier : un rapport en arrière-plan, et une question pendant ce temps.
import { setTimeout } from "node:timers/promises";
import { Client } from "@langchain/langgraph-sdk";
import { contexteDe } from "./contexte.ts";

type Message = { content: string | { text?: string }[] };
type Etat = { messages: Message[] };

const client = new Client({ apiUrl: "http://localhost:2024" });
const { thread_id: fil } = await client.threads.create();
const context = await contexteDe("c.dumont");
const debut = Date.now();

const dire = (qui: string, texte: string) => {
  const secondes = Math.round((Date.now() - debut) / 1000);
  console.log(`[${secondes} s] ${qui} : ${texte}`);
};
const texteDe = ({ content }: Message) =>
  typeof content === "string" ? content
    : content.map((bloc) => bloc.text ?? "").join("");

/** Pose une question au guichet, montre sa réponse, compte les messages. */
async function demander(question: string) {
  dire("Claire", question);
  const { messages } = await client.runs.wait(fil, "guichet", {
    input: { messages: [{ role: "user", content: question }] }, context,
  }) as Etat;
  dire("Guichet", messages.map(texteDe).at(-1) ?? "");
  return messages.length;
}

await demander("Fais rédiger le rapport d'expertise du dossier ORM-2041.");
const vus = await demander("Quelle est la franchise de ce dossier ?");

// Plus aucune question : le prochain message vient de l'expert.
for (;;) {
  await setTimeout(2000);
  const { status, values } = await client.threads.get<Etat>(fil);
  if (status === "busy" || values.messages.length === vus) continue;
  dire("Guichet", values.messages.map(texteDe).at(-1) ?? "");
  break;
}
