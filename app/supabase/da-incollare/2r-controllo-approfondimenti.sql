-- Controllo degli approfondimenti (dopo 1r-approfondimenti-non-settimanali.sql). Si incolla nell'SQL Editor e si preme Run.
-- Mostra una tabella: la riga deve dire OK.
select
  case when count(*) filter (where stile = 'workshop' and attivo) = 0 then 'OK' else 'DA SISTEMARE' end as esito,
  'Nessuna lezione settimanale "Approfondimenti" ancora attiva' as controllo,
  count(*) filter (where stile = 'workshop' and attivo) as ancora_attive
from public.lesson_templates;
