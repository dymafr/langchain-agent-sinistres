-- Un troisième rôle, pour la mémoire de l'agent. Il crée ses tables dans son propre schéma, et ne voit ni les contrats ni les dossiers.
create role agent_memoire login password 'memoire';
grant create on database ormelune to agent_memoire;
