// Ce que la console dit de votre agent : sa configuration, lue sur l'objet que vous exportez.
export async function decrireAgent(agent: any) {
  if (!agent) return null;
  const o = agent.options ?? {};
  const consignes = typeof o.systemPrompt === "string" ? o.systemPrompt : o.systemPrompt?.text;
  const graphe = await (agent.graph ?? agent).getGraphAsync?.().catch(() => null);
  const modele = typeof o.model === "string" ? o.model.split(":").at(-1) : o.model?.model ?? o.model?._defaultConfig?.model;
  const interne = Boolean(agent.options); // createAgent construit son propre graphe : on ne montre que ceux que vous écrivez
  return {
    modele,
    effort: o.model?._defaultConfig?.outputConfig?.effort,
    consignes,
    outils: (o.tools ?? []).map((t: any) => t.name),
    middlewares: (o.middleware ?? []).map((m: any) => m.name),
    sortieStructuree: Boolean(o.responseFormat),
    memoire: Boolean(o.checkpointer ?? agent.checkpointer),
    etapes: interne || !graphe ? [] : Object.keys(graphe.nodes).filter((n) => !n.startsWith("__")),
    aretes: interne || !graphe ? [] : graphe.edges.map((e: any) => ({ de: e.source, vers: e.target, condition: e.conditional ? e.data ?? "" : null })),
  };
}
