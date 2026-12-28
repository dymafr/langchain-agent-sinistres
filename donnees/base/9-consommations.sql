-- Ce que chaque gestionnaire consomme en appels au modèle, mois par mois.
create table consommations (
  gestionnaire  text not null,
  mois          date not null,
  depense       numeric not null default 0, -- appels finis, en dollars
  reserve       numeric not null default 0, -- appels en cours, en dollars
  primary key (gestionnaire, mois)
);

grant select, insert, update on consommations to agent_ecriture;
grant select on consommations to agent_lecture;
