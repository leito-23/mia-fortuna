-- Mia Fortuna · cuenta capítulos reales (un intervalo 11-22 cuenta como 12). Ejecutar una sola vez.
alter table public.chapters add column if not exists number_end numeric;

-- Rellena los intervalos ya subidos a partir de su título ("Capítulos 11-22")
update public.chapters
set number_end = (regexp_match(title, '(\d+(?:\.\d+)?)\s*[-–]\s*(\d+(?:\.\d+)?)\s*$'))[2]::numeric
where number_end is null and title ~ '^(cap[ií]tulos?|extras?)\s*\d+(\.\d+)?\s*[-–]\s*\d+(\.\d+)?\s*$' ;

create or replace view public.manhwa_list with (security_invoker=true) as
select m.*,
  (select coalesce(sum(case when c.number_end > c.number then floor(c.number_end)-floor(c.number)+1 else 1 end),0)::bigint
     from public.chapters c where c.manhwa_id=m.id and c.published and c.kind='main') as chapter_count,
  (select coalesce(sum(case when c.number_end > c.number then floor(c.number_end)-floor(c.number)+1 else 1 end),0)::bigint
     from public.chapters c where c.manhwa_id=m.id and c.published and c.kind='extra') as extra_count
from public.manhwas m;

grant select on public.manhwa_list to anon, authenticated;
