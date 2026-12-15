# GameFree — migrazione account a Supabase Auth

## Stato
Fase 1 completata: schema profili predisposto in Supabase e trigger di creazione profilo collegato a `auth.users`.
Il sito pubblico non è ancora stato modificato: il login legacy resta attivo finché la nuova integrazione non supera i test.

## Obiettivi
- Spostare password, verifica email, login, logout e sessioni su Supabase Auth.
- Non cambiare interfaccia, catalogo o codice dei giochi.
- Conservare nickname e salvataggi locali durante la transizione.
- Non importare password legacy in tabelle Supabase e non inviare password in chiaro a funzioni personalizzate.
- Mantenere separato il sistema della classifica mondiale e la sua Edge Function.

## Schema backend predisposto
Tabella `public.user_profiles`:
- `id`: UUID uguale a `auth.users.id`, cancellazione a cascata.
- `display_name`, `username`: metadati profilo, non credenziali.
- RLS attiva; un utente autenticato può leggere/creare/aggiornare soltanto il proprio profilo.
- Username univoco senza distinzione tra maiuscole e minuscole.
- Trigger su `auth.users` crea automaticamente il profilo dai metadati di registrazione. In caso di username già occupato, aggiunge un suffisso derivato dall'UUID.

## Strategia per gli account legacy
1. Al primo accesso, la pagina verifica localmente che l'email e la password corrispondano al vecchio record presente su quel browser.
2. Invece di creare una sessione legacy, avvia `supabase.auth.signUp` con la stessa email/password e metadati nickname.
3. Supabase invia la propria email di conferma. La vecchia proprietà `verified` non viene considerata prova di possesso dell'indirizzo.
4. Dopo la conferma, l'utente accede con Supabase Auth. Solo allora si può eliminare il campo password dal record locale e conservare temporaneamente i dati non sensibili necessari alla transizione.
5. Gli account non presenti sul browser originale dovranno usare il flusso di recupero/registrazione assistita; non esiste un modo sicuro per ricostruire password che non sono state fornite al server.

## Fasi successive
- Integrare il client Supabase JS nel portale e sostituire i listener di login/registrazione/logout.
- Gestire il ritorno dal link di conferma e il ripristino sessione.
- Conservare i salvataggi locali indicizzati per email durante la prima release; valutare la sincronizzazione cloud in una fase separata.
- Testare registrazione, conferma email, login, logout, refresh, recupero password e collisioni username su una copia/ambiente di test.
- Rimuovere il vecchio archivio di password soltanto dopo aver completato e verificato il flusso di migrazione.

## Vincoli di sicurezza
- Nessuna service-role key nel browser.
- Nessuna password o codice di verifica scritto in tabelle applicative o localStorage dopo il completamento della migrazione.
- Il client non può assegnare ruoli privilegiati.
- Non modificare la tabella `leaderboard`, le sue policy o `submit-leaderboard-score` per questa migrazione.
- Non cambiare HTML/CSS dei giochi o sandbox degli iframe.
