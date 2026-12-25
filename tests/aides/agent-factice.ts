// Un agent sans modèle payant, pour essayer la passerelle et la console : il écrit toujours la même réponse, mot à mot.
import { createAgent } from "langchain";
import { AIMessage, AIMessageChunk, type BaseMessage } from "@langchain/core/messages";
import { BaseChatModel } from "@langchain/core/language_models/chat_models";
import { ChatGenerationChunk } from "@langchain/core/outputs";

const REPONSE = "Un flexible a cédé sous l'évier. La cuisine et le parquet du salon sont touchés. À vérifier avant de décider : l'arrivée d'eau est-elle coupée, des photos existent-elles, un professionnel a-t-il constaté la rupture ? La garantie, la franchise et le montant dépendent du contrat, qui ne figure pas dans la demande. Aucune conclusion n'est possible sans ce contrat.";
const USAGE = { input_tokens: 212, output_tokens: 71, total_tokens: 283 };
const PAUSE = Number(process.env.PAUSE ?? 0);

class ModeleFactice extends BaseChatModel {
  model = "modele-factice";
  getLsParams(options: this["ParsedCallOptions"]) {
    return { ...super.getLsParams(options), ls_model_name: "modele-factice" };
  }
  _llmType() {
    return "factice";
  }
  bindTools() {
    return this;
  }
  async _generate() {
    return { generations: [{ text: REPONSE, message: new AIMessage({ content: REPONSE, usage_metadata: USAGE }) }] };
  }
  async *_streamResponseChunks(_messages: BaseMessage[], _options: this["ParsedCallOptions"], suivi?: any) {
    const id = `factice-${Date.now()}`;
    for (const mot of REPONSE.match(/\S+\s*/g)!) {
      if (PAUSE) await new Promise((r) => setTimeout(r, PAUSE));
      const chunk = new ChatGenerationChunk({ text: mot, message: new AIMessageChunk({ id, content: mot }) });
      yield chunk;
      await suivi?.handleLLMNewToken(mot, undefined, undefined, undefined, undefined, { chunk });
    }
    yield new ChatGenerationChunk({ text: "", message: new AIMessageChunk({ id, content: "", usage_metadata: USAGE }) });
  }
}

export const agent = createAgent({ model: new ModeleFactice({}) });
