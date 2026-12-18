-- Mia Fortuna · tipo de capítulo (normal o extra). Ejecutar una sola vez en Supabase > SQL Editor.
alter table public.chapters add column if not exists kind text not null default 'main' check (kind in ('main','extra'));
alter table public.chapters drop constraint if exists chapters_manhwa_id_number_key;
alter table public.chapters drop constraint if exists chapters_unique_num;
alter table public.chapters add constraint chapters_unique_num unique (manhwa_id, kind, number);
