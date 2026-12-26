// npm run depenses : le temps et le coût de chaque dossier, depuis hier.
import { Client } from "langsmith";

const client = new Client();
const { environments } = await client.agents.retrieve(process.env.LANGSMITH_AGENT_ID!);
const local = environments.find((e) => e.environment === "LOCAL");
if (!local) throw new Error("Aucune trace en local pour cet agent.");
const depuisHier = {
  project_ids: [local.tracer_session_id],
  min_start_time: new Date(Date.now() - 24 * 3_600_000).toISOString(),
};

type Total = { demandes: number; secondes: number; dollars: number };
const totaux = new Map<string, Total>();
function totalDe(metadata?: Record<string, unknown> | null) {
  const dossier = String(metadata?.dossier ?? "sans dossier");
  const total = totaux.get(dossier) ?? { demandes: 0, secondes: 0, dollars: 0 };
  totaux.set(dossier, total);
  return total;
}

// Le temps se lit sur la demande entière.
for await (const demande of client.runs.query({
  ...depuisHier, is_root: true, selects: ["LATENCY_SECONDS", "METADATA"],
})) {
  const total = totalDe(demande.metadata);
  total.demandes += 1;
  total.secondes += Number(demande.latency_seconds ?? 0);
}

// Le coût se lit sur chaque appel au modèle.
for await (const appel of client.runs.query({
  ...depuisHier, run_type: "LLM", selects: ["TOTAL_COST", "METADATA"],
})) {
  totalDe(appel.metadata).dollars += Number(appel.total_cost ?? 0);
}

const tableau = [...totaux].map(([dossier, t]) => [dossier, {
  demandes: t.demandes,
  "secondes par demande": Number((t.secondes / t.demandes).toFixed(1)),
  "dollars au total": t.dollars.toFixed(6),
}]);
console.table(Object.fromEntries(tableau));
