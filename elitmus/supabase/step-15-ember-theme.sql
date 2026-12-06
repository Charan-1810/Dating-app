-- Step 15: allow the "Ember" chat theme (black and red, like the Premium card).
-- Run once in Supabase → SQL Editor, AFTER step-14-chat-theme.sql.
-- Blush stays the default; this only adds Ember to the list of allowed themes.

alter table public.matches drop constraint if exists matches_chat_theme_check;
alter table public.matches
  add constraint matches_chat_theme_check
  check (chat_theme in ('blush', 'garden', 'lagoon', 'dusk', 'midnight', 'ember', 'classic'));
