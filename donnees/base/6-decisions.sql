-- Le journal des décisions : qui a décidé quoi, et quand.
create table decisions (
  fil        text not null,
  prise_le   timestamptz not null,
  dossier    text not null references dossiers,
  auteur     text not null,
  decision   text not null,
  montant    numeric(10, 2) not null, -- celui que la personne a lu
  precision  text, -- la vétusté corrigée, ou le motif d'un refus
  primary key (fil, prise_le) -- la même décision ne s'écrit qu'une fois
);

-- L'application ajoute et relit. Elle ne peut ni modifier ni supprimer.
grant insert on decisions to agent_ecriture;
grant select on decisions to agent_lecture;
