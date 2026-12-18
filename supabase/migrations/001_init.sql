-- Mia Fortuna · esquema, seguridad (RLS) y buckets. Ejecutar en Supabase > SQL Editor.
create table public.manhwas(
  id uuid primary key default gen_random_uuid(), slug text unique not null,
  title text not null, alt_title text, synopsis text, author text, artist text,
  genres text[] not null default '{}',
  status text not null default 'ongoing' check (status in ('ongoing','finished','paused')),
  published_on date, cover_path text, featured boolean not null default false,
  created_at timestamptz not null default now());
create table public.chapter_groups(
  id uuid primary key default gen_random_uuid(),
  manhwa_id uuid not null references public.manhwas(id) on delete cascade,
  name text not null, sort_order int not null default 0, created_at timestamptz not null default now());
create table public.chapters(
  id uuid primary key default gen_random_uuid(),
  manhwa_id uuid not null references public.manhwas(id) on delete cascade,
  group_id uuid references public.chapter_groups(id) on delete set null,
  number numeric not null,            -- número del capítulo (NO son las páginas)
  title text, pdf_path text not null,
  file_size bigint not null default 0, page_count int,   -- páginas: dato informativo aparte
  published boolean not null default true,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  unique (manhwa_id, number));
create table public.admins(user_id uuid primary key references auth.users(id) on delete cascade);
create index on public.chapters(manhwa_id, number);
create index on public.chapters(created_at desc);

create view public.manhwa_list with (security_invoker=true) as
  select m.*, (select count(*) from public.chapters c where c.manhwa_id=m.id and c.published) as chapter_count
  from public.manhwas m;

create function public.is_admin() returns boolean language sql security definer stable set search_path=public
as $$ select exists(select 1 from public.admins where user_id=auth.uid()) $$;

alter table public.manhwas enable row level security;
alter table public.chapter_groups enable row level security;
alter table public.chapters enable row level security;
alter table public.admins enable row level security;
create policy "ver manhwas" on public.manhwas for select using (true);
create policy "ver grupos" on public.chapter_groups for select using (true);
create policy "ver capitulos" on public.chapters for select using (published or public.is_admin());
create policy "admin manhwas" on public.manhwas for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy "admin grupos" on public.chapter_groups for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy "admin capitulos" on public.chapters for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy "leer mi fila" on public.admins for select to authenticated using (user_id=auth.uid());

-- Almacenamiento: lectura pública, escritura solo admin; el servidor valida tipo y tamaño.
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types) values
 ('covers','covers',true,5242880,array['image/jpeg','image/png','image/webp']),
 ('chapters','chapters',true,52428800,array['application/pdf'])
on conflict (id) do nothing;
create policy "admin escribe archivos" on storage.objects for all to authenticated
  using (bucket_id in ('covers','chapters') and public.is_admin())
  with check (bucket_id in ('covers','chapters') and public.is_admin());
