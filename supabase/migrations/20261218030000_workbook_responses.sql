-- Signed-in workbook responses. One row per user, lesson and field.
-- Safe to apply again if the migration was first run in the SQL Editor.
begin;
create table if not exists public.lhl_workbook_responses (
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  lesson_slug text not null check (lesson_slug ~ '^[a-z0-9-]{1,120}$'),
  field_key text not null check (field_key ~ '^answer-[0-9]{1,6}$'),
  response text not null check (char_length(response) <= 100000),
  updated_at timestamptz not null default now(),
  primary key (user_id, lesson_slug, field_key)
);
alter table public.lhl_workbook_responses enable row level security;
revoke all on public.lhl_workbook_responses from public, anon, authenticated;
grant select, insert, update on public.lhl_workbook_responses to authenticated;
do $policies$
begin
  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'lhl_workbook_responses' and policyname = 'Read own workbook responses') then
    create policy "Read own workbook responses"
      on public.lhl_workbook_responses for select to authenticated
      using ((select auth.uid()) = user_id);
  end if;
  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'lhl_workbook_responses' and policyname = 'Create own workbook responses') then
    create policy "Create own workbook responses"
      on public.lhl_workbook_responses for insert to authenticated
      with check ((select auth.uid()) = user_id);
  end if;
  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'lhl_workbook_responses' and policyname = 'Update own workbook responses') then
    create policy "Update own workbook responses"
      on public.lhl_workbook_responses for update to authenticated
      using ((select auth.uid()) = user_id)
      with check ((select auth.uid()) = user_id);
  end if;
end
$policies$;
commit;
