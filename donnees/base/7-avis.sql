-- Ce que les gestionnaires pensent des réponses de l'agent.
create table avis (
  execution    uuid primary key, -- un avis par réponse
  donne_le     timestamptz not null default now(),
  auteur       text not null,
  dossier      text not null references dossiers,
  question     text not null, -- gardées ici : les traces s'effacent
  reponse      text not null,
  utile        boolean not null,
  commentaire  text not null
);

grant insert on avis to agent_ecriture;
grant select on avis to agent_lecture;
