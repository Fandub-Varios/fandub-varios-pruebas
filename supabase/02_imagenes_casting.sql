-- Migración no destructiva. Ejecutar en el mismo proyecto Supabase ANTES del parche web.
begin;
alter table public.fv_casting add column if not exists character_images jsonb not null default '{}'::jsonb;
alter table public.fv_casting add column if not exists requirements text not null default '';
alter table public.fv_casting add column if not exists demo_url text not null default '';
do $$ begin
 if not exists(select 1 from pg_constraint where conrelid='public.fv_casting'::regclass and conname='fv_casting_images_object') then
  alter table public.fv_casting add constraint fv_casting_images_object check(jsonb_typeof(character_images)='object');
 end if;
 if not exists(select 1 from pg_constraint where conrelid='public.fv_casting'::regclass and conname='fv_casting_requirements_length') then
  alter table public.fv_casting add constraint fv_casting_requirements_length check(char_length(requirements)<=4000);
 end if;
 if not exists(select 1 from pg_constraint where conrelid='public.fv_casting'::regclass and conname='fv_casting_demo_https') then
  alter table public.fv_casting add constraint fv_casting_demo_https check(demo_url='' or (char_length(demo_url)<=1000 and demo_url ~* '^https://[^[:space:]/?#]+[^[:space:]]*$'));
 end if;
end $$;
grant usage on schema public to anon, authenticated;
grant select(character_images,requirements,demo_url) on public.fv_casting to anon, authenticated;
grant insert(character_images,requirements,demo_url), update(character_images,requirements,demo_url) on public.fv_casting to authenticated;
-- Las políticas de fv_casting existentes conservan los borradores solo para administradores
-- y todas las escrituras están condicionadas a public.fv_is_admin().
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('fv-casting-images','fv-casting-images',false,2097152,array['image/jpeg','image/png','image/webp'])
on conflict(id) do update set public=false,file_size_limit=excluded.file_size_limit,allowed_mime_types=excluded.allowed_mime_types;
create or replace function public.fv_casting_image_public(p_name text) returns boolean
language sql stable security definer set search_path='' as $$
 select exists(
  select 1 from public.fv_casting c
  cross join lateral jsonb_each_text(c.character_images) j
  where c.status in ('open','closed') and j.key=any(c.characters) and j.value=p_name
 )
$$;
revoke all on function public.fv_casting_image_public(text) from public;
grant execute on function public.fv_casting_image_public(text) to anon,authenticated;
-- Nunca hacer público el bucket. Las lecturas selectivas permiten enlaces firmados de corta duración.
drop policy if exists fv_casting_images_select on storage.objects;
create policy fv_casting_images_select on storage.objects for select to anon,authenticated
using (bucket_id='fv-casting-images' and ((select public.fv_is_admin()) or public.fv_casting_image_public(name)));
drop policy if exists fv_casting_images_insert on storage.objects;
create policy fv_casting_images_insert on storage.objects for insert to authenticated
with check (bucket_id='fv-casting-images' and (select public.fv_is_admin()) and name ~ '^portraits/[0-9a-f-]{36}\.(jpg|png|webp)$');
drop policy if exists fv_casting_images_update on storage.objects;
create policy fv_casting_images_update on storage.objects for update to authenticated
using (bucket_id='fv-casting-images' and (select public.fv_is_admin()))
with check (bucket_id='fv-casting-images' and (select public.fv_is_admin()) and name ~ '^portraits/[0-9a-f-]{36}\.(jpg|png|webp)$');
drop policy if exists fv_casting_images_delete on storage.objects;
create policy fv_casting_images_delete on storage.objects for delete to authenticated
using (bucket_id='fv-casting-images' and (select public.fv_is_admin()));
commit;
