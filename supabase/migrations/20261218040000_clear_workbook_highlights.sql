-- Clear a selection from one or more highlights while preserving the unselected fragments.
-- SECURITY INVOKER and the existing row-level policies restrict all changes to the caller.
begin;
create or replace function public.lhl_clear_workbook_highlight(
  p_lesson text, p_originals jsonb, p_replacements jsonb
) returns setof public.lhl_workbook_highlights
language plpgsql
security invoker
set search_path = ''
as $function$
declare
  v_user uuid := auth.uid();
  v_deleted integer;
begin
  if v_user is null or p_lesson is null or
     jsonb_typeof(p_originals) is distinct from 'array' or
     jsonb_typeof(p_replacements) is distinct from 'array' then
    raise exception 'Invalid highlight request';
  end if;
  if jsonb_array_length(p_originals) = 0 then
    return;
  end if;
  delete from public.lhl_workbook_highlights h
    using jsonb_to_recordset(p_originals) as o(id uuid,start_offset integer,end_offset integer,passage text,color text)
    where h.user_id = v_user and h.lesson_slug = p_lesson
      and h.id = o.id and h.start_offset = o.start_offset and h.end_offset = o.end_offset
      and h.passage = o.passage and h.color = o.color;
  get diagnostics v_deleted = row_count;
  if v_deleted <> jsonb_array_length(p_originals) then
    raise exception 'Highlights changed; reload the lesson and try again';
  end if;
  insert into public.lhl_workbook_highlights(user_id,lesson_slug,start_offset,end_offset,passage,color,created_at)
    select distinct on (r.start_offset,r.end_offset) v_user,p_lesson,r.start_offset,r.end_offset,r.passage,r.color,coalesce(r.created_at,now())
    from jsonb_to_recordset(p_replacements) as r(start_offset integer,end_offset integer,passage text,color text,created_at timestamptz)
    order by r.start_offset,r.end_offset,r.created_at desc nulls last
    on conflict (user_id,lesson_slug,start_offset,end_offset) do nothing;
  return query
    select h.* from public.lhl_workbook_highlights h
    where h.user_id = v_user and h.lesson_slug = p_lesson
      and exists (select 1 from jsonb_to_recordset(p_replacements) as r(start_offset integer,end_offset integer)
        where r.start_offset = h.start_offset and r.end_offset = h.end_offset);
end;
$function$;
revoke all on function public.lhl_clear_workbook_highlight(text,jsonb,jsonb) from public,anon,authenticated;
grant execute on function public.lhl_clear_workbook_highlight(text,jsonb,jsonb) to authenticated;
commit;
