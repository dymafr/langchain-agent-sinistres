-- La recherche par le sens : l'extension pgvector, et un schéma pour les clauses.
create extension vector;
create role indexeur login password 'index';
create schema clauses authorization indexeur;

-- L'agent lit les clauses, sans pouvoir les changer.
grant usage on schema clauses to agent_lecture;
alter default privileges for role indexeur in schema clauses
  grant select on tables to agent_lecture;
