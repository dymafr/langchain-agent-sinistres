-- La date du sinistre, connue depuis la déclaration.
alter table dossiers add column survenu_le date;

update dossiers set survenu_le = declare.jour
from (values
  ('ORM-2041', date '2026-03-14'),
  ('ORM-2063', date '2026-03-14'),
  ('ORM-2058', date '2026-03-14')
) as declare (reference, jour)
where dossiers.reference = declare.reference;

-- Un dossier sans date ne peut plus être créé.
alter table dossiers alter column survenu_le set not null;
