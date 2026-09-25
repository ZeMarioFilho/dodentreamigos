ALTER TABLE public.weapons ADD COLUMN army text;
ALTER TABLE public.weapons ADD CONSTRAINT weapons_army_check CHECK (army IS NULL OR army IN ('Allies','Axis','Ambos'));
UPDATE public.weapons w SET army = v.army FROM (VALUES
('thompson','Allies'),('mp40','Axis'),('spring','Allies'),('k98_scoped','Axis'),('mg42','Axis'),('mp44','Axis'),
('30cal','Allies'),('m1carbine','Allies'),('bar','Allies'),('frag_ger','Axis'),('c96','Axis'),('frag_us','Allies'),
('punch','Ambos'),('colt','Allies'),('bazooka','Allies'),('p38','Axis'),('pschreck','Axis'),('k98','Axis'),
('garand','Allies'),('amerknife','Allies'),('spade','Axis'),('riflegren_ger','Axis')
) AS v(dod, army) WHERE w.dod_name = v.dod;