// Le bandeau d'accord : l'action proposée par l'agent, et trois réponses possibles.
import { net } from "./format.js";

const NOMS = { demander_piece: "Demander une pièce", dossier: "Dossier", piece: "Pièce" };
const nommer = (mot) => net(NOMS[mot] ?? mot);

const menu = (nom, valeurs, actuelle) => `<label>${nommer(nom)}<select name="${nom}">${valeurs.map((v) => `<option${v === actuelle ? " selected" : ""}>${net(v)}</option>`).join("")}</select></label>`;

export function accord(question) {
  if (!question) return "";
  const { action, description, choix } = question, valeurs = question.arguments;
  return `<section class="accord"><h3>Accord demandé : ${nommer(action).toLowerCase()}</h3><p>${net(description)}</p>
    <dl>${Object.entries(valeurs).map(([nom, v]) => `<div><dt>${nommer(nom)}</dt><dd>${net(String(v))}</dd></div>`).join("")}</dl>
    <div class="gestes"><button class="bouton plein" data-geste="approve">Approuver</button>${Object.keys(choix).length ? '<button class="bouton" data-geste="edit">Modifier</button>' : ""}<button class="bouton" data-geste="reject">Refuser</button></div>
    <form data-forme="edit" hidden>${Object.entries(choix).map(([nom, liste]) => menu(nom, liste, valeurs[nom])).join("")}<button class="bouton">Envoyer la modification</button></form>
    <form data-forme="reject" hidden><label>Motif<input name="motif" required minlength="5" maxlength="200" autocomplete="off" placeholder="L'agent le lira"></label><button class="bouton">Confirmer le refus</button></form></section>`;
}

/** La réponse donnée, telle qu'elle reste dans la conversation. */
export function resumer(decision) {
  if (decision.type === "approve") return "Accord donné.";
  if (decision.type === "reject") return `Refusé : ${decision.message.replace(/^.*? : /, "")}`;
  return `Accord donné, avec une correction : ${Object.values(decision.edited_action.args).join(", ")}.`;
}
