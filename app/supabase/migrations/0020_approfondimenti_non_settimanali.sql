-- Gli approfondimenti non sono una lezione che si ripete ogni settimana: sono eventi con date loro (tabella events).
-- Si incolla nell'SQL Editor di Supabase. Si può rilanciare senza danni.
--
-- La lezione fissa "Approfondimenti" della domenica alle 9:00 (stile "workshop") non si cancella, perché eventuali prenotazioni
-- la richiamano: si spegne, e sparisce dalle lezioni della settimana, dalla Home e dal Programma. Gli approfondimenti restano
-- come eventi (Programma, Aggiungi) e compaiono nel calendario degli eventi.

update public.lesson_templates set attivo = false where stile = 'workshop' and attivo;
