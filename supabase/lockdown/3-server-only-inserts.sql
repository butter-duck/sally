-- Step 3. Run ONLY after the bot-check code (api/submit.js) is live and a test
-- response submitted through the live form has shown up on the admin page.
-- Running it earlier stops the live form saving anything.
--
-- Afterwards the anon key (the one in the public JS bundle) can no longer
-- insert responses at all. New responses arrive only through api/submit.js,
-- which checks the Turnstile token and the work email, then saves with the
-- service role key. That makes step 2's work-email insert policy redundant,
-- so it goes too; the rule now lives only in src/workEmail.js.
--
-- To undo (reopen direct inserts), re-run supabase/lockdown/2-lockdown.sql.

begin;

drop policy if exists "anyone can submit a response with a work email" on public.responses;
revoke insert on public.responses from anon, authenticated;

commit;
