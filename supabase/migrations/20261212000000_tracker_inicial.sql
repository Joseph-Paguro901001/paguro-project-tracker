-- Project Tracker: documentos (tareas y actas) con la misma forma que la base del artefacto de claude.ai.
-- Ver es público; escribir solo para correos en public.editores.

create table public.docs (
  coleccion text not null check (coleccion in ('tareas', 'actas')),
  id text not null check (length(id) between 1 and 120),
  data jsonb not null check (jsonb_typeof(data) = 'object'),
  version integer not null default 1,
  creado timestamptz not null default now(),
  actualizado timestamptz not null default now(),
  actualizado_por text,
  primary key (coleccion, id)
);

-- Quién puede editar. Se administra desde el panel de Supabase (o SQL); la web no la lee.
create table public.editores (
  email text primary key check (email = lower(email)),
  agregado timestamptz not null default now()
);

create function public.es_editor() returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (select 1 from public.editores e where e.email = lower(auth.jwt() ->> 'email'));
$$;
revoke all on function public.es_editor() from public;
grant execute on function public.es_editor() to anon, authenticated;

-- Versión y autor de cada cambio (equivale al ifVersion del artefacto).
create function public.docs_versionar() returns trigger
language plpgsql set search_path = ''
as $$
begin
  if tg_op = 'UPDATE' then
    new.version := old.version + 1;
    new.creado := old.creado;
  end if;
  new.actualizado := now();
  new.actualizado_por := auth.jwt() ->> 'email';
  return new;
end;
$$;
create trigger docs_versionar before insert or update on public.docs
  for each row execute function public.docs_versionar();

alter table public.docs enable row level security;
alter table public.editores enable row level security;

create policy "docs: lectura pública" on public.docs for select to anon, authenticated using (true);
create policy "docs: editores crean" on public.docs for insert to authenticated with check (public.es_editor());
create policy "docs: editores cambian" on public.docs for update to authenticated using (public.es_editor()) with check (public.es_editor());
create policy "docs: editores borran" on public.docs for delete to authenticated using (public.es_editor());

-- Tiempo real: los cambios llegan a todas las páginas abiertas.
alter table public.docs replica identity full;
alter publication supabase_realtime add table public.docs;

-- Evidencias en archivo: lectura pública, subida solo para editores.
insert into storage.buckets (id, name, public, file_size_limit)
values ('evidencias', 'evidencias', true, 26214400);

create policy "evidencias: editores suben" on storage.objects for insert to authenticated
  with check (bucket_id = 'evidencias' and public.es_editor());
create policy "evidencias: editores borran" on storage.objects for delete to authenticated
  using (bucket_id = 'evidencias' and public.es_editor());
