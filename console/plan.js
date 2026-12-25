// Le plan coté d'un logement, vu de dessus. Une unité vaut un centimètre ; les données sont dans donnees/plans.json.
import { m2, net } from "./format.js";

const MUR = "#29323f", TRAIT = "#5c6470", COTE = "#8a97a8";
const metres = (cm) => (cm / 100).toLocaleString("fr-FR", { minimumFractionDigits: 2 });
const rect = ([x, y, l, h], attributs) => `<rect x="${x}" y="${y}" width="${l}" height="${h}" ${attributs}/>`;

function porte([x, y, l, axe, vers]) {
  const h = axe === "h", o = h ? [x, vers > 0 ? y + 10 : y] : [vers > 0 ? x + 10 : x, y];
  const bout = h ? [o[0], o[1] + vers * l] : [o[0] + vers * l, o[1]], ferme = h ? [o[0] + l, o[1]] : [o[0], o[1] + l];
  return `${rect(h ? [x, y - 1, l, 12] : [x - 1, y, 12, l], 'fill="#fff"')}<path d="M${o}L${bout}" stroke="${MUR}" stroke-width="3"/><path d="M${bout}A${l} ${l} 0 0 ${h === vers > 0 ? 0 : 1} ${ferme}" fill="none" stroke="#93a0b0" stroke-width="1.5"/>`;
}
const entree = ([x, l]) => `${rect([x, 639, l, 22], 'fill="#fff"')}<path d="M${x} 640V${640 - l}" stroke="${MUR}" stroke-width="4"/><path d="M${x} ${640 - l}A${l} ${l} 0 0 1 ${x + l} 640" fill="none" stroke="#93a0b0" stroke-width="1.5"/>`;
const fenetre = ([x, y, l]) => `${rect([x, y, l, 20], `fill="#fff" stroke="${MUR}" stroke-width="2"`)}<path d="M${x} ${y + 10}h${l}" stroke="${MUR}" stroke-width="2"/>`;
const EAU = {
  evier: '<rect width="140" height="54" rx="4"/><rect x="8" y="8" width="56" height="38" rx="7"/><rect x="72" y="8" width="60" height="38" rx="7"/>',
  baignoire: '<rect width="72" height="174" rx="5"/><rect x="7" y="7" width="58" height="160" rx="24"/>',
  lavabo: '<rect width="74" height="42" rx="5"/><ellipse cx="37" cy="21" rx="24" ry="13"/>',
  wc: '<rect y="40" width="50" height="22" rx="4"/><ellipse cx="25" cy="18" rx="19" ry="24"/>',
  "chauffe-eau": '<circle r="32"/><path d="M-17 0h34M0-17v34"/>',
};
/** Une cote entre a et b. Verticale, elle se lit de bas en haut. */
function cote(a, b, y, { vertical = false, couleur = COTE, encre = "#444746", dehors = -10 } = {}) {
  const p = (x, z) => (vertical ? `${z} ${x}` : `${x} ${z}`), m = (a + b) / 2;
  return `<path d="M${p(a, y)}L${p(b, y)}M${p(a, y - 9)}L${p(a, y + 9)}M${p(b, y - 9)}L${p(b, y + 9)}" stroke="${couleur}" stroke-width="1.5"/><text transform="translate(${p(m, y + dehors)})${vertical ? " rotate(-90)" : ""}" text-anchor="middle" font-size="22" fill="${encre}">${metres(b - a)}</text>`;
}

/** Les zones de la fiche, avec leur lettre et leur cadre : la pièce entière si l'agent n'a donné que son nom. */
export function zonesDuPlan(plan, zones = []) {
  return zones.flatMap((z, i) => {
    const piece = plan.pieces.find(([nom]) => nom.toLowerCase() === z.piece.toLowerCase());
    const cadre = z.cadre ?? piece?.slice(1, 5);
    return cadre ? [{ ...z, lettre: String.fromCharCode(65 + i), cadre, entiere: !z.cadre || (piece && cadre[2] * cadre[3] === piece[3] * piece[4]), surface: (cadre[2] * cadre[3]) / 1e4 }] : [];
  });
}

export function dessinerPlan(plan, fiche = {}, choisies = []) {
  const zones = zonesDuPlan(plan, fiche.zones);
  const zone = (z) => {
    const actif = choisies.includes(z.lettre), [x, y, l, h] = z.cadre;
    return `<g class="zone" data-zone="${z.lettre}">${rect(z.cadre, `fill="#0b57d0" fill-opacity="${actif ? 0.2 : 0.08}"`)}${rect(z.cadre, `fill="url(#hachures)" opacity="${actif ? 1 : 0.55}"`)}${rect([x + 2, y + 2, l - 4, h - 4], `fill="none" stroke="#0b57d0" stroke-width="${actif ? 4 : 2}" ${actif ? "" : 'stroke-dasharray="10 7"'}`)}</g>`;
  };
  const etiquette = (z) => {
    const actif = choisies.includes(z.lettre), [x, y, , h] = z.cadre;
    return `<g transform="translate(${x + 14} ${y + h - 62})"><rect width="132" height="44" rx="10" fill="#fff" stroke="${actif ? "#0b57d0" : "#a9c3ee"}" stroke-width="2"/><rect x="7" y="7" width="30" height="30" rx="8" fill="${actif ? "#0b57d0" : "#d3e3fd"}"/><text x="22" y="29" text-anchor="middle" font-size="20" font-weight="600" fill="${actif ? "#fff" : "#0842a0"}">${z.lettre}</text><text x="48" y="30" font-size="23" font-weight="500">${m2(z.surface)}</text></g>${z.entiere ? "" : cote(x, x + z.cadre[2], y + h + 36, { couleur: "#0b57d0", encre: "#0842a0", dehors: 30 }) + cote(y, y + h, x + z.cadre[2] + 28, { vertical: true, couleur: "#0b57d0", encre: "#0842a0", dehors: 24 })}`;
  };
  const surface = ([, , , l, h, , , mesuree]) => mesuree ?? (l * h) / 1e4;
  const nom = (p) => {
    const couverte = zones.find((z) => z.entiere && z.piece.toLowerCase() === p[0].toLowerCase());
    if (couverte) { const [x, y, , h] = couverte.cadre; return `<text x="${x + 16}" y="${y + h - 80}" font-size="24" font-weight="600">${net(p[0])}</text>`; }
    return `<text x="${p[5]}" y="${p[6]}" font-size="24" font-weight="600">${net(p[0])}</text><text x="${p[5]}" y="${p[6] + 29}" font-size="22" fill="${TRAIT}">${m2(surface(p))}</text>`;
  };
  const total = plan.pieces.reduce((s, p) => s + surface(p), 0) + (plan.wc ? (plan.wc[2] * plan.wc[3]) / 1e4 : 0);
  const fuite = fiche.origine && zones[1] ? (() => { const [ox, oy] = fiche.origine, [x, y, l] = zones[1].cadre, but = [x + l / 2 - 10, y + 180]; return `<path d="M${ox + 8} ${oy + 12}C${ox + 8} ${but[1] - 40} ${ox + 90} ${but[1]} ${x - 8} ${but[1]}L${but}" fill="none" stroke="#0b57d0" stroke-width="3" stroke-dasharray="2 9" stroke-linecap="round"/><path d="m${but[0] - 8} ${but[1] - 10} 14 10-14 10" fill="none" stroke="#0b57d0" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>`; })() : "";
  const origine = fiche.origine ? `<g transform="translate(${fiche.origine})"><circle r="15" fill="#fff" stroke="#ba1a1a" stroke-width="3"/><circle r="6" fill="#ba1a1a"/><text x="26" y="30" font-size="21" font-weight="500" fill="#93000a">Origine</text></g>` : "";
  return `<svg viewBox="-92 -78 1386 800" role="img" aria-label="Plan du logement${zones.length ? `, ${zones.length} zones touchées` : ""}">
<defs><pattern id="hachures" width="14" height="14" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><path d="M0 0V14" stroke="#0b57d0" stroke-width="1.6" opacity=".5"/></pattern></defs>
${rect([-20, -20, 1300, 680], `fill="${MUR}"`)}${plan.pieces.map((p) => rect(p.slice(1, 5), 'fill="#fff"')).join("")}
${plan.wc ? rect([plan.wc[0] - 10, plan.wc[1] - 10, plan.wc[2] + 20, plan.wc[3] + 10], `fill="${MUR}"`) + rect(plan.wc, 'fill="#fff"') : ""}
${zones.map(zone).join("")}${plan.passages.map((p) => rect([p[0] - 1, p[1], p[2] + 2, p[3]], `fill="${zones.length ? "#dbe6f9" : "#fff"}"`)).join("")}
${plan.portes.map(porte).join("")}${entree(plan.entree)}${plan.fenetres.map(fenetre).join("")}
<g fill="#fff" stroke="${TRAIT}" stroke-width="2">${plan.eau.map(([sorte, x, y]) => `<g transform="translate(${x} ${y})">${EAU[sorte]}</g>`).join("")}</g>
${fuite}${origine}${zones.map(etiquette).join("")}${plan.pieces.map(nom).join("")}${plan.wc ? `<text x="${plan.wc[0] + 12}" y="${plan.wc[1] + 42}" font-size="21" font-weight="600">WC</text>` : ""}
${plan.cotes.haut.map(([a, b]) => cote(a, b, -46)).join("")}${plan.cotes.gauche.map(([a, b]) => cote(a, b, -46, { vertical: true })).join("")}
<g transform="translate(0 694)"><path d="M0 0h200M0-6v12M100-6v12M200-6v12" stroke="${TRAIT}" stroke-width="2"/><path d="M0 0h100" stroke="${TRAIT}" stroke-width="6"/><text x="214" y="7" font-size="21" fill="${TRAIT}">2 m</text><text x="1260" y="7" text-anchor="end" font-size="21" fill="${TRAIT}">${plan.type}, ${m2(total)}. Cotes en mètres.</text></g></svg>`;
}
