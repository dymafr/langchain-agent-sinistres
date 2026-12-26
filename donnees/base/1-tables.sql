-- Les contrats de la compagnie, et les dossiers de sinistre ouverts.
create table contrats (
  numero     text primary key,
  assure     text not null,
  formule    text not null,
  garanties  text[] not null,
  fin        date not null,
  franchise  integer not null, -- en euros
  plafond    integer not null  -- en euros
);

create table dossiers (
  reference  text primary key,
  contrat    text not null references contrats,
  titre      text not null
);

-- L'agent se connecte avec ce rôle : il lit ces deux tables, et ne peut rien changer.
create role agent_lecture login password 'lecture';
grant select on contrats, dossiers to agent_lecture;
