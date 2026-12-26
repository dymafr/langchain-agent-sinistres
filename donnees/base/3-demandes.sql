-- Les demandes de pièces à envoyer aux assurés. Une pièce ne se demande qu'une fois par dossier.
create table demandes (
  dossier    text not null references dossiers,
  piece      text not null,
  demandeur  text not null,
  creee_le   timestamptz not null default now(),
  primary key (dossier, piece)
);

-- Un second rôle, pour écrire : il ajoute des demandes, il ne peut ni les modifier ni les supprimer.
create role agent_ecriture login password 'ecriture';
grant select, insert on demandes to agent_ecriture;
