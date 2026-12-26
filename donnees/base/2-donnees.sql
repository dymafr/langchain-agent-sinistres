insert into contrats values
  ('FC-208814', 'Mme Inès Valmont', 'Foyer Confort', '{Dégâts des eaux,Incendie,Vol,Bris de glace}', '2026-09-01', 150, 15000),
  ('FE-114206', 'Mme Léa Morvan', 'Foyer Essentiel', '{Dégâts des eaux,Incendie}', '2026-06-01', 300, 8000),
  ('FC-197530', 'M. Paul Serrano', 'Foyer Confort', '{Dégâts des eaux,Incendie,Vol,Bris de glace}', '2026-11-01', 75, 10000);

insert into dossiers values
  ('ORM-2041', 'FC-208814', 'Dégât des eaux'),
  ('ORM-2063', 'FE-114206', 'Vol avec effraction'),
  ('ORM-2058', 'FC-197530', 'Bris de glace');

-- Le reste du portefeuille : 49 997 contrats fictifs.
insert into contrats
select
  case when confort then 'FC-' else 'FE-' end || (300000 + n),
  case when n % 2 = 0
    then 'Mme ' || (array['Alice','Camille','Chloé','Emma','Hélène','Jeanne','Louise','Manon','Nora','Sarah'])[1 + n / 2 % 10]
    else 'M. ' || (array['Adam','Bruno','Damien','Hugo','Jules','Karim','Louis','Marc','Simon','Thomas'])[1 + n / 2 % 10]
  end || ' ' || (array['Aubert','Besson','Carlier','Delmas','Estève','Fournel','Garnier','Huet','Imbert','Joly','Lacaze','Mercier','Noël','Pasquier','Rivoire','Tessier','Vidal'])[1 + n % 17],
  case when confort then 'Foyer Confort' else 'Foyer Essentiel' end,
  case when confort then '{Dégâts des eaux,Incendie,Vol,Bris de glace}' else '{Dégâts des eaux,Incendie}' end::text[],
  date '2026-04-01' + n % 365,
  (array[75,150,300])[1 + n % 3],
  case when confort then 15000 else 8000 end
from (select n, n % 5 < 3 as confort from generate_series(1, 49997) as n) as portefeuille;
