// Les réglages de production, vérifiés quand le serveur démarre.
import * as z from "zod";

const CLE = z.string().min(20);
const SECRET = z.string().min(32); // openssl rand -hex 32
// Une autre machine : ici, ce serait la base du développeur.
const AILLEURS = /^(?!localhost$|127\.|0\.0\.0\.0$|\[::1?\]$)/;
const BASE = z.url({ protocol: /^postgres(ql)?$/, hostname: AILLEURS });

const PRODUCTION = z.object({
  ANTHROPIC_API_KEY: CLE,
  GOOGLE_API_KEY: CLE,
  SESSION_SECRET: SECRET,
  ARTISANS_SECRET: SECRET,
  ARTISANS_URL: z.url({ protocol: /^https$/ }),
  BASE_URL: BASE,
  BASE_ECRITURE_URL: BASE,
  BASE_MEMOIRE_URL: BASE,
});

/** Les noms des réglages absents ou faux. Jamais leur valeur. */
export function manques(reglages: Record<string, string | undefined>) {
  const { error } = PRODUCTION.safeParse(reglages);
  return error?.issues.map(({ path }) => path.join()) ?? [];
}

if (process.env.NODE_ENV === "production") {
  const noms = manques(process.env);
  if (noms.length) throw new Error(`Réglages à revoir : ${noms.join(", ")}`);
}
