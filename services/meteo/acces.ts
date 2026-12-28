// Seuls les services de la maison lisent les relevés : ils présentent une clé.
import { Auth, HTTPException } from "@langchain/langgraph-sdk/auth";

export const auth = new Auth().authenticate((requete) => {
  const cle = process.env.METEO_CLE;
  if (!cle || requete.headers.get("authorization") !== `Bearer ${cle}`) {
    throw new HTTPException(401, { message: "Clé de service inconnue." });
  }
  return { identity: "service", permissions: [] };
});
