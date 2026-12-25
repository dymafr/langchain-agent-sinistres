// npm run conversation : une deuxième question, avec tout l'échange renvoyé au modèle.
import { HumanMessage, SystemMessage, type BaseMessage } from "langchain";
import { modele } from "./modele.ts";

const messages: BaseMessage[] = [
  new SystemMessage("Tu instruis des sinistres habitation. Réponds en une phrase."),
  new HumanMessage("Le flexible sous l'évier de la cuisine a lâché cette nuit."),
];

const premiere = await modele.invoke(messages);
messages.push(premiere, new HumanMessage("Dans quelle pièce est la fuite ?"));

const seconde = await modele.invoke(messages);
messages.push(seconde);

for (const message of messages) console.log(`[${message.type}] ${message.text}\n`);
