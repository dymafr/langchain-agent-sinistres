// npm run memoire : trois questions, dans deux conversations.
import { agent } from "./agent.ts";
import { contexteDe } from "./contexte.ts";

const context = await contexteDe("c.dumont");

async function demander(conversation: string, question: string) {
  const { messages } = await agent.invoke(
    { messages: [{ role: "user", content: question }] },
    { context, configurable: { thread_id: conversation } },
  );
  console.log(`\n[${conversation}] ${question}`);
  console.log(messages.at(-1)!.text);
  console.log(`${messages.length} messages en mémoire`);
}

await demander("A", "ORM-2041 : quelle est la franchise ?");
await demander("A", "Et quelle pièce manque ?");
await demander("B", "Et quelle pièce manque ?");
