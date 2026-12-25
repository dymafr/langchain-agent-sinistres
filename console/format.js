// Mise en forme des nombres et des textes.
const deux = new Intl.NumberFormat("fr-FR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
export const nombre = (n) => new Intl.NumberFormat("fr-FR").format(n);
export const dollars = (n) => `${n.toLocaleString("fr-FR", { minimumFractionDigits: 6, maximumFractionDigits: 6 })}\u00a0$`;
export const m2 = (n) => `${n.toLocaleString("fr-FR", { minimumFractionDigits: 1, maximumFractionDigits: 1 })}\u00a0m²`;
export const duree = (ms) => (ms >= 60_000 ? `${Math.floor(ms / 60_000)} min ${Math.round((ms % 60_000) / 1000)} s` : ms < 1000 ? `${Math.round(ms)} ms` : `${deux.format(ms / 1000)} s`);
export const chrono = (ms) => (ms / 1000).toFixed(3);
export const net = (t) => String(t ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
