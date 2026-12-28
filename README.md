# Agent sinistres

Ormelune est une compagnie d'assurance habitation fictive. L'agent lit une déclaration de sinistre et prépare le dossier pour un gestionnaire.
La Console sinistres, son interface, est fournie : vous écrivez l'agent, dans `src/agent.ts`.

Les assurés et les dossiers sont fictifs.

## Installer

Il vous faut Node.js 26 ou plus récent, Git et une clé d'API chez un fournisseur de modèles.

```bash
git clone --branch depart https://github.com/dymafr/langchain-agent-sinistres.git
cd langchain-agent-sinistres
npm install
cp .env.example .env   # puis collez votre clé dans .env
npm run verifier
```

## La base des contrats

À partir du chapitre 3, l'agent lit une base PostgreSQL. Elle tourne dans Docker :

```bash
docker compose up -d --wait   # la créer, ou la relancer
docker compose down -v        # la supprimer, avec ses données
```

`docker compose up` recrée les tables et les 50 000 contrats fictifs à partir de `donnees/base/`.

## Le suivi dans LangSmith

À partir du chapitre 6, chaque demande laisse une trace dans LangSmith. Créez une clé dans votre compte, remplissez les lignes `LANGSMITH_` du fichier `.env`, puis passez `LANGSMITH_TRACING` à `true`.

## Lancer

| Commande | Effet |
| --- | --- |
| `npm run console` | Ouvre la console sur http://localhost:3000 et relance l'agent à chaque modification du code |
| `npm run serveur` | Lance Agent Server en développement, sur le port 2024 ; ajoutez `AGENT_SERVER_URL` dans `.env` pour que la console s'en serve |
| `npm run mcp` | Expose l'agent à d'autres assistants par MCP, sur le port 4200 ; Agent Server doit tourner |
| `npm run poser "question" [dossier]` | Interroge l'agent par ce serveur MCP, au nom de `UTILISATEUR` |
| `npm run vitrier` | Lance l'agent de la Vitrerie Marlin, un partenaire, sur le port 4300 |
| `npm run devis "demande"` | Demande un devis à cet agent, sans passer par le nôtre |
| `npm run deposer [dossiers]` | Confie des dossiers à Agent Server, sans attendre |
| `npm run avis` | Liste les réponses jugées inutiles, avec leur raison |
| `npm run incidents [n]` | Pose de nouveau les questions qui ont déjà échoué, n fois chacune |
| `npm run proposer` | Propose une correction des consignes, d'après les avis négatifs, dans un nouveau fichier |
| `npm run essayer <version> [n]` | Compare une version proposée à celle en service, n fois par cas |
| `npm run plafonds` | Montre la dépense du mois, par gestionnaire |
| `npm run bord` | Montre deux appels en même temps, au bord du plafond |
| `npm run surveiller [jour]` | Signale les dossiers que plus rien ne fait avancer |
| `npm run avancement` | Dit où en sont ces dossiers |
| `npm run decider <dossier> approuver` | Répond à la question d'un dossier, sur le serveur |
| `npm run gestion` | Lance le logiciel de gestion, prévenu par webhook, sur le port 2026 ; Agent Server doit tourner |
| `npm run controler <gestionnaire>` | Vérifie qu'un serveur en ligne accepte une session, refuse le reste, et joint ses bases |
| `npm run encours` | Le code de ce poste sait-il finir les dossiers du serveur ? `reprendre` relance les oubliés |
| `npm run qualite <branche>` | Compare les consignes proposées à celles de cette branche, d'après les mesures ; `origin/main` par défaut |
| `npm run dockerfile` | Écrit le Dockerfile du serveur, d'après `langgraph.json` |
| `npm run purger <gestionnaire> [jours]` | Supprime ses conversations sur Agent Server |
| `npm run agent` | Lance `src/agent.ts` dans le terminal |
| `npm run modele` | Pose une question au modèle seul, sans l'agent |
| `npm run conversation` | Pose deux questions, la seconde avec tout l'échange |
| `npm run resumer` | Résume les trois dossiers |
| `npm run reglages` | Essaie trois réglages sur la même demande |
| `npm run pieces` | Fait lire une photo et une facture au modèle |
| `npm run cout` | Mesure le coût de trois déclarations, et l'estime pour mille |
| `npm run boucle` | Montre chaque aller-retour entre le modèle et les outils |
| `npm run depenses` | Affiche le temps et le coût de chaque dossier, d'après LangSmith |
| `npm run references` | Pose à l'agent dix questions dont on connaît la réponse, et note chacune |
| `npm run demander "question"` | Pose une question à l'agent, et affiche ses outils et ses jetons |
| `npm run indexer` | Range un vecteur par article des conditions générales dans la base |
| `npm run meteo` | Lance le service Météo, un autre serveur d'agents, sur le port 2025 |
| `npm run releve Rochebrune 2026-03-14` | Interroge son graphe, étape par étape |
| `npm run chercher "question"` | Compare la recherche par les mots et par le sens |
| `npm run partenaire` | Lance le serveur MCP du réseau d'artisans, sur le port 4100 |
| `npm run partenaires` | Lit les rendez-vous de deux gestionnaires sur ce serveur, sans modèle |
| `npm run verifier` | Vérifie Node.js, les paquets, la clé et le port, sans afficher la clé |
| `npm test` | Lance les tests, sans appeler de modèle ; la base doit tourner |
| `npm run types` | Vérifie les types |

## Organisation

| Dossier | Contenu |
| --- | --- |
| `src/agent.ts` | Votre agent |
| `src/fourni/passerelle.ts` | Le serveur : il appelle l'agent et envoie ses événements à la console |
| `src/fourni/adaptateur.ts` | La traduction du flux de LangChain en événements |
| `src/fourni/evenements.ts` | La liste des événements, avec leurs champs |
| `src/fourni/partenaire.ts` | Le serveur MCP d'un partenaire, à lancer à côté de la console |
| `src/serveur.ts` | Ce que l'application demande à Agent Server |
| `src/mcp.ts` | Le serveur MCP de l'agent |
| `src/reparateur.ts`, `src/devis.ts` | Le dialogue avec l'agent d'un réparateur, par A2A |
| `src/fourni/vitrier.ts` | L'agent de ce réparateur, à lancer à côté de la console |
| `src/meteo.ts` | Le graphe distant du service Météo, et l'étape qui l'utilise |
| `services/meteo/` | Ce service : son graphe, son accès, ses relevés |
| `src/gestion.ts` | Le logiciel de gestion : il reçoit les notifications, relit les fils et rattrape les absences |
| `src/auth.ts` | Qui parle au serveur, et ce qu'il peut voir |
| `src/environnement.ts` | Les réglages exigés en production |
| `src/sante.ts` | Un petit graphe qui dit si le serveur joint les bases |
| `.github/workflows/livraison.yml` | Les contrôles joués par GitHub avant d'accepter un changement dans `main` |
| `langgraph.json` | Les graphes que le serveur charge |
| `langgraph.studio.json` | Les mêmes, sans authentification, pour Studio sur votre poste |
| `console/` | L'interface, sans framework |
| `cadrage/` | Une fiche à remplir avant de commencer un autre agent, et un exemple |
| `src/outils.ts`, `src/base.ts` | Les outils de l'agent, et l'accès à la base des contrats |
| `donnees/` | Les dossiers de sinistre, les plans des logements, la base des contrats et les conditions générales |
| `tests/` | Les tests du code fourni |

La branche `depart` contient le projet sans agent. Chaque branche `chapitre-…` contient le code à la fin de ce chapitre.
