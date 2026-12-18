-- Mia Fortuna · arreglo del conteo. Ejecutar una sola vez en Supabase > SQL Editor.
alter table public.chapters add column if not exists number_end numeric;

-- El relleno anterior no reconocía mayúsculas ("Capítulos 11-22"); este sí
update public.chapters
set number_end = (regexp_match(title, '(\d+(?:\.\d+)?)\s*[-–]\s*(\d+(?:\.\d+)?)\s*$'))[2]::numeric
where number_end is null and title ~* '^(cap[ií]tulos?|extras?)\s*\d+(\.\d+)?\s*[-–]\s*\d+(\.\d+)?\s*$';

-- El total es hasta donde llegaste: 1-10 + 11-21 = 21
create or replace view public.manhwa_list with (security_invoker=true) as
select m.*,
  (select coalesce(floor(max(coalesce(c.number_end,c.number))),0)::bigint
     from public.chapters c where c.manhwa_id=m.id and c.published and c.kind='main') as chapter_count,
  (select coalesce(floor(max(coalesce(c.number_end,c.number))),0)::bigint
     from public.chapters c where c.manhwa_id=m.id and c.published and c.kind='extra') as extra_count
from public.manhwas m;

grant select on public.manhwa_list to anon, authenticated;
