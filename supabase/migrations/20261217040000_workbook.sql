-- Applied in production. For fresh projects only.
begin;
create table public.lhl_workbook_progress (
  user_id uuid not null references auth.users(id) on delete cascade,
  lesson_slug text not null,
  completed boolean not null default false,
  last_opened_at timestamptz not null default now(),
  primary key(user_id, lesson_slug)
);
alter table public.lhl_workbook_progress enable row level security;
revoke all on public.lhl_workbook_progress from public, anon, authenticated;
grant select, insert, update on public.lhl_workbook_progress to authenticated;
create policy "Own workbook progress" on public.lhl_workbook_progress
for all to authenticated using ((select auth.uid()) = user_id)
with check ((select auth.uid()) = user_id);
commit;
begin;
create table public.lhl_workbook_highlights (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  lesson_slug text not null check (lesson_slug ~ '^[a-z0-9-]{1,120}$'),
  start_offset integer not null check (start_offset >= 0),
  end_offset integer not null check (end_offset > start_offset),
  passage text not null check (length(passage) between 1 and 100000),
  color text not null check (color in ('yellow','orange','green','cyan','pink')),
  created_at timestamptz not null default now(),
  unique(user_id, lesson_slug, start_offset, end_offset)
);
alter table public.lhl_workbook_highlights enable row level security;
revoke all on public.lhl_workbook_highlights from public, anon, authenticated;
grant select, insert, update, delete on public.lhl_workbook_highlights to authenticated;
create policy "Manage own workbook highlights" on public.lhl_workbook_highlights
for all to authenticated using ((select auth.uid()) = user_id)
with check ((select auth.uid()) = user_id);
commit;
