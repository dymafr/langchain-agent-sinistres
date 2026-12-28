// La console : elle parle à la passerelle, met l'état à jour et redessine ce qui a changé.
import { commencer, nouvelEtat, recevoir, totaux } from "./etat.js";
import { dessinerPlan } from "./plan.js";
import { accord, resumer } from "./accord.js";
import { chrono, dollars, duree, net, nombre } from "./format.js";

const TRACES = {
  dossier: '<path d="M3 6.500A1.500 1.500 0 0 1 4.500 5H9l2 2.500h8.500A1.500 1.500 0 0 1 21 9v8.500a1.500 1.500 0 0 1-1.500 1.500h-15A1.500 1.500 0 0 1 3 17.500z"/>',
  lancer: '<path d="M8 5.500v13l10.500-6.500z"/>', envoyer: '<path d="M5 12h13M12.500 6.500 18 12l-5.500 5.500"/>', alerte: '<circle cx="12" cy="12" r="8.500"/><path d="M12 7.500v5.500M12 16v.200"/>',
  modele: '<path d="M12 4v16M4 12h16M6.800 6.800l10.400 10.400M17.200 6.800 6.800 17.200"/>', outil: '<path d="M14.500 6.500a4 4 0 0 0-5 5L4 17v3h3l5.500-5.500a4 4 0 0 0 5-5L15 12l-3-3z"/>',
};
const icone = (nom) => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true">${TRACES[nom]}</svg>`;
const STATUTS = { pret: "Prêt", cours: "En cours", reprise: "En cours", attente: "En attente", termine: "Terminé", erreur: "Erreur" };
const $ = (id) => document.getElementById(id);

let serveur = null, choisi = null, connecte = null, horloge = 0, partiA = 0;
const etats = new Map(); // un état par dossier : changer de dossier ne perd rien
const dossier = () => serveur.dossiers.find((d) => d.id === choisi);
const etat = () => etats.get(cle(choisi));
/** Les dossiers du gestionnaire connecté ; tous, tant que le projet ne connaît pas de gestionnaires. */
const suivis = () => { if (serveur.session !== undefined) return serveur.dossiers; const g = serveur.gestionnaires?.find((x) => x.identifiant === connecte); return g ? serveur.dossiers.filter((d) => g.dossiers.includes(d.id)) : serveur.dossiers; };
const cle = (d) => (connecte ? `${connecte} ${d}` : d); // un état par gestionnaire et par dossier
const occupe = () => [...etats.values()].some((e) => ["cours", "reprise"].includes(e.statut));

/* ---------- Dessin : chaque zone n'est réécrite que si son contenu change ---------- */
const dessines = new Map();
function poser(id, html) {
  if (dessines.get(id) === html) return;
  dessines.set(id, html);
  $(id).innerHTML = html;
}
const puce = (statut) => `<span class="puce ${statut}">${STATUTS[statut]}</span>`;

/** Personne n'est connecté : ni dossier, ni conversation. */
function accueillir() {
  for (const id of ["dossiers", "statut", "faits", "declaration", "configuration", "accord", "plan", "mesures", "appels", "journal"]) poser(id, "");
  poser("titre", "<h1>Connectez-vous</h1>");
  poser("messages", '<div class="vide"><strong>Aucun dossier</strong><p>Vos dossiers s\'affichent une fois connecté.</p></div>');
  $("lancer").disabled = $("poser").disabled = true;
}
const choix = (g) => `<option value="${g.identifiant}"${g.identifiant === connecte ? " selected" : ""}>${net(g.nom)}</option>`;

function dessiner() {
  poser("connexion", serveur.gestionnaires?.length ? `<label for="gestionnaire">Connecté</label><select id="gestionnaire"${occupe() ? " disabled" : ""}>${connecte ? "" : "<option>Personne</option>"}${serveur.gestionnaires.map(choix).join("")}</select>` : "");
  poser("version", `<b>agent-sinistres</b><span class="mono">v${serveur.version.replace(/\.0$/, "")}</span>`);
  if (!choisi) return accueillir();
  const d = dossier(), e = etat();
  poser("dossiers", suivis().map((x) => `<button data-dossier="${x.id}" ${x.id === choisi ? 'aria-current="page"' : ""}><span class="mono">${x.id}</span><i class="point ${etats.get(cle(x.id)).statut}" title="${STATUTS[etats.get(cle(x.id)).statut]}"></i><small>${net(x.titre)}</small></button>`).join(""));
  poser("titre", `<p class="fil">Dossiers / <span class="mono">${d.id}</span></p><h1>${net(d.titre)}</h1>`);
  poser("statut", puce(e.statut));
  poser("faits", [["Déclaré par", d.assure], ["Lieu", d.lieu], ["Sinistre du", d.date]].map(([nom, valeur]) => `<div><small>${nom}</small>${net(valeur)}</div>`).join(""));
  poser("declaration", net(d.declaration));
  poser("configuration", configuration(serveur.agent, d));
  poser("messages", fil(e));
  poser("accord", accord(e.attentes[0]));
  poser("plan", dessinerPlan(serveur.plans[d.id], e.fiche));
  poser("mesures", mesures(e));
  poser("appels", appels(e));
  poser("journal", journal(e));
  $("journal").scrollTop = $("journal").scrollHeight;
  if (e.statut === "cours" || e.statut === "attente") $("messages").scrollTop = $("messages").scrollHeight;
  $("lancer").disabled = $("poser").disabled = occupe() || !serveur.agent;
  $("question").hidden = e.attentes.length > 0; // on répond d'abord à la question posée
}

/** Un retour simple coupe une ligne de code : il disparaît à l'écran, sauf après un titre et avant un élément de liste. */
const recomposer = (texte) => texte.replace(/^(?!#)(.+)\n(?!\n|#|- |\d+\. )/gm, "$1 ");

function configuration(agent, d) {
  if (!agent) return `<p class="avis">${icone("alerte")}<span>${net(serveur.erreurAgent)}</span></p>`;
  const liste = (noms) => noms.map((n) => `<span class="mono">${net(n)}</span>`).join(", ");
  const lignes = [["Modèle", `<span class="mono">${net(agent.modele)}</span>`], ...(agent.effort ? [["Effort", `<span class="mono">${net(agent.effort)}</span>`]] : []), ["Outils", agent.outils.length ? liste(agent.outils) : "Aucun"], ["Mémoire", agent.memoire ? "Par conversation" : "Aucune"], ["Réponse", agent.sortieStructuree ? "Structurée" : "Texte libre"], ...(agent.middlewares.length ? [["Middlewares", liste(agent.middlewares.map((n) => n.replace(/Middleware$/, "")))]] : [])];
  return `<dl>${lignes.map(([a, b]) => `<dt>${a}</dt><dd>${b}</dd>`).join("")}</dl>${agent.consignes ? `<h3>Consignes</h3><p class="cadre">${net(recomposer(agent.consignes))}</p>` : ""}<details><summary>Message envoyé</summary><p class="cadre">${net(d.message)}</p></details>`;
}

function fil(e) {
  const echange = e.messages.some((m) => m.auteur === "vous"); // seul, un message n'a pas besoin de nom
  if (e.erreur) return `${e.messages.map((m) => message(m, echange)).join("")}<p class="avis erreur">${icone("alerte")}<span>${net(e.erreur)}</span></p>`;
  if (e.statut === "reprise") return `${e.messages.map((m) => message(m, echange)).join("")}<p class="attente">L'agent continue sur le serveur.</p>`;
  if (!e.messages.length) return e.statut === "cours" ? '<p class="attente">Le modèle n\'a pas encore répondu.</p>' : `<div class="vide"><strong>Aucune réponse</strong><p>${serveur.agent ? "Lancez l'agent : il reçoit la déclaration, et sa réponse s'écrit ici." : "L'agent se définit dans src/agent.ts."}</p></div>`;
  const attend = e.statut === "cours" && e.messages.at(-1).auteur === "vous";
  return e.messages.map((m, i) => message(m, echange, e.statut === "cours" && i === e.messages.length - 1)).join("") + (attend ? '<p class="attente">Le modèle n\'a pas encore répondu.</p>' : "");
}
const message = (m, echange, enCours) => `<article class="${m.auteur}${m.regle ? " ecarte" : ""}">${echange ? `<small>${m.auteur === "vous" ? "Vous" : "Agent"}</small>` : ""}<p>${net(m.decision ? resumer(m.decision) : m.texte)}${enCours === true && m.auteur === "agent" ? '<i class="curseur"></i>' : ""}</p>${m.regle ? `<p class="regle">${icone("alerte")}<span>${net(m.regle)}</span></p>` : ""}${(m.clauses ?? []).map((c) => `<blockquote class="clause"><strong>Article ${net(c.article)}</strong> ${net(c.titre)}<p>${net(c.extrait)}</p></blockquote>`).join("")}${enCours === false ? juger(m) : ""}</article>`;

/** Sous une réponse finie : utile, ou pas utile et pourquoi. La passerelle relit elle-même la question et la réponse. */
function juger(m) {
  const derniere = m.execution && etat().messages.findLast((x) => x.execution === m.execution) === m; // pas les phrases dites avant un outil
  if (!serveur.avis || !derniere || occupe()) return "";
  if (m.avis === "ouvert") return `<form class="juger" data-juger="${m.id}"><label>Que manque-t-il ?<input name="commentaire" maxlength="500" autocomplete="off"></label><button type="submit">Envoyer</button></form>`;
  if (m.avis) return `<p class="juger">${m.avis}</p>`;
  return `<p class="juger" data-juger="${m.id}"><button data-utile="oui">Utile</button><button data-utile="non">Pas utile</button></p>`;
}
const juge = (cible) => etat()?.messages.find((m) => m.id === cible.closest("[data-juger]")?.dataset.juger);
async function envoyerAvis(m, utile, commentaire = "") {
  const e = etat();
  const corps = { dossierId: choisi, conversation: e.conversation, execution: m.execution, message: m.id, utile, commentaire };
  const reponse = await fetch("/api/avis", { method: "POST", body: JSON.stringify(corps) }).catch(() => null);
  m.avis = reponse?.ok ? "Avis enregistré." : "Avis non enregistré : regardez le terminal de la console.";
  dessiner();
}


function mesures(e) {
  const t = totaux(e), cases = [["Durée", e.journal.length ? duree(e.statut === "cours" ? horloge : e.duree) : "–"], ["Premier mot", t.premierMot === undefined ? "–" : duree(t.premierMot)], ["Jetons en entrée", t.connus ? nombre(t.entree) : "–"], ["Jetons en sortie", t.connus ? nombre(t.sortie) : "–"]];
  if (t.cout !== undefined) cases.push(["Coût", dollars(t.cout)]);
  return cases.map(([nom, valeur]) => `<div><small>${nom}</small><strong>${valeur}</strong></div>`).join("");
}

function appels(e) {
  if (!e.appels.length) return '<p class="tiers">Aucun appel.</p>';
  const fin = Math.max(e.statut === "cours" ? horloge : e.duree, 1);
  return e.appels.map((a) => {
    const jusqua = a.fin ?? fin, gauche = (a.debut / fin) * 100, largeur = Math.max(((jusqua - a.debut) / fin) * 100, 0.6);
    return `<div class="appel">${icone(a.sorte)}<span class="mono">${net(a.nom)}</span>${a.tentative > 1 ? `<small>tentative ${a.tentative}</small>` : ""}<div class="piste"><u class="${a.erreur ? "erreur" : a.sorte}" style="left:${gauche}%;width:${largeur}%"></u></div><b>${duree(jusqua - a.debut)}</b></div>`;
  }).join("");
}

const enLigne = (o) => JSON.stringify(o, null, 1).replace(/\n\s*/g, " ");

/** Les événements bruts. Un message arrive en dizaines de morceaux : les premiers tiennent sur une ligne, les derniers restent visibles un par un. */
const VISIBLES = 8;
function journal(e) {
  const lignes = [];
  let suite = [];
  const vider = () => {
    const [premier] = suite, avant = suite.slice(0, -VISIBLES);
    if (avant.length) lignes.push(ligne(premier.t, `message.morceau <i>× ${avant.length}</i>`, { messageId: premier.messageId }));
    for (const m of suite.slice(-VISIBLES)) lignes.push(ligne(m.t, "message.morceau", { texte: m.texte }, true));
    suite = [];
  };
  for (const evenement of e.journal) {
    const { t, type, ...reste } = evenement;
    if (type === "message.morceau") { suite.push(evenement); continue; }
    vider();
    lignes.push(ligne(t, type, reste));
  }
  vider();
  return lignes.join("") || '<p class="tiers">Aucun événement.</p>';
}
const ligne = (t, type, reste, courte) => `<p class="${courte ? "courte" : ""}"><time>${chrono(t ?? 0)}</time><span>${type}</span>${Object.keys(reste).length ? `<code>${net(enLigne(reste))}</code>` : ""}</p>`;

/* ---------- Dialogue avec la passerelle : un événement JSON par ligne ---------- */
async function demander(chemin, corps = {}) {
  const e = etat(), dossierId = choisi, posees = e.attentes;
  commencer(e, corps.texte);
  partiA = performance.now();
  const battement = setInterval(() => { horloge = performance.now() - partiA; dessiner(); }, 100);
  horloge = 0;
  dessiner();
  try {
    const reponse = await fetch(`/api/${chemin}`, { method: "POST", body: JSON.stringify({ dossierId, ...(connecte && { gestionnaire: connecte }), conversation: e.conversation, ...corps }) });
    if (!reponse.ok) throw new Error((await reponse.json()).erreur);
    e.conversation = reponse.headers.get("x-conversation");
    let reste = "";
    for await (const morceau of reponse.body.pipeThrough(new TextDecoderStream())) {
      const lignes = (reste + morceau).split("\n");
      reste = lignes.pop();
      for (const ligne of lignes) recevoir(e, JSON.parse(ligne));
      horloge = performance.now() - partiA;
      dessiner();
    }
    if (e.statut === "cours") throw new TypeError("flux coupé");
  } catch (erreur) {
    recevoir(e, { t: Math.round(performance.now() - partiA), type: "execution.fin", statut: "erreur", erreur: erreur instanceof TypeError ? "La passerelle ne répond plus : regardez le terminal où tourne npm run console." : erreur.message });
    e.attentes = posees; // la réponse n'est pas passée : la question reste
  } finally {
    clearInterval(battement);
    dessiner();
  }
}

document.addEventListener("click", (c) => {
  const utile = c.target.closest("[data-utile]")?.dataset.utile;
  if (utile === "oui") return void envoyerAvis(juge(c.target), true);
  if (utile === "non") {
    juge(c.target).avis = "ouvert";
    dessiner();
    return document.querySelector(".juger input").focus();
  }
  const id = c.target.closest("[data-dossier]")?.dataset.dossier;
  if (!id) return;
  choisi = id;
  dessiner();
});
document.addEventListener("submit", (s) => {
  if (!s.target.matches("form.juger")) return;
  s.preventDefault();
  void envoyerAvis(juge(s.target), false, new FormData(s.target).get("commentaire"));
});
document.addEventListener("change", async (c) => {
  if (c.target.id !== "gestionnaire") return;
  if (serveur.session !== undefined) { // la passerelle ouvre une session, puis n'envoie que les dossiers de cette personne
    await fetch("/api/connexion", { method: "POST", body: JSON.stringify({ gestionnaire: c.target.value }) });
    serveur = null;
    return charger();
  }
  connecte = c.target.value;
  preparer();
  dessiner();
});
$("lancer").addEventListener("click", () => {
  etats.set(cle(choisi), nouvelEtat());
  demander("lancer");
});
$("question").addEventListener("submit", (c) => {
  c.preventDefault();
  const texte = $("texte").value.trim();
  if (!texte || $("poser").disabled) return;
  $("texte").value = "";
  demander("message", { texte });
});

$("accord").addEventListener("click", (c) => {
  const geste = c.target.closest("[data-geste]")?.dataset.geste, [question] = etat().attentes;
  if (!geste || occupe()) return;
  if (geste === "approve") return demander("reponse", { interruptionId: question.interruptionId, decision: { type: "approve" } });
  for (const f of $("accord").querySelectorAll("form")) f.hidden = f.dataset.forme !== geste;
  $("accord").querySelector(`[data-forme="${geste}"] :is(select, input)`)?.focus();
});
$("accord").addEventListener("submit", (c) => {
  c.preventDefault();
  const { action, arguments: prevus, interruptionId } = etat().attentes[0], saisie = Object.fromEntries(new FormData(c.target));
  const decision = c.target.dataset.forme === "edit" ? { type: "edit", edited_action: { name: action, args: { ...prevus, ...saisie } } } : { type: "reject", message: `Refusé par le gestionnaire : ${saisie.motif}` };
  demander("reponse", { interruptionId, decision });
});

async function charger() {
  const recu = await (await fetch("/api/console")).json();
  if (serveur?.demarrage === recu.demarrage) return;
  serveur = recu; // la passerelle a redémarré : le code de l'agent a changé
  if (serveur.session !== undefined) connecte = serveur.session?.identifiant ?? null;
  else if (!serveur.gestionnaires?.some((g) => g.identifiant === connecte)) connecte = serveur.gestionnaires?.[0]?.identifiant ?? null;
  preparer();
  dessiner();
}
/** Un état pour chaque dossier affiché, et un dossier choisi parmi eux. */
function preparer() {
  for (const d of suivis()) if (!etats.has(cle(d.id))) {
    etats.set(cle(d.id), nouvelEtat());
    reprendre(d.id);
  }
  if (!suivis().some((d) => d.id === choisi)) choisi = suivis()[0]?.id ?? null;
}
/** Avec Agent Server, la conversation est gardée là-bas : on la relit à l'ouverture, et tant que l'agent travaille. */
async function reprendre(id) {
  const e = etats.get(cle(id)), adresse = `/api/fil?dossier=${id}`;
  const fil = await fetch(adresse).then((r) => (r.ok ? r.json() : null), () => null);
  if (!fil || (e.conversation && e.conversation !== fil.conversation) || e.statut === "cours") return; // une demande est partie entre-temps
  const statut = { busy: "reprise", interrupted: "attente", error: "erreur" }[fil.statut] ?? "termine";
  Object.assign(e, { conversation: fil.conversation, messages: fil.messages, attentes: fil.attentes, statut });
  if (statut === "reprise") setTimeout(() => reprendre(id), 1000);
  dessiner();
}
// npm run console relance la passerelle à chaque enregistrement : la console relit alors la configuration de l'agent.
setInterval(() => { if (serveur && !occupe()) charger().catch(() => {}); }, 1000);
await charger();
