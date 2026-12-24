-- Fandub Varios | ejecutar una sola vez en un proyecto Supabase propio.
-- No colocar claves service_role ni contraseñas en el sitio.
begin;
create schema if not exists fv_private;
revoke all on schema fv_private from public, anon, authenticated;
create table fv_private.admins (user_id uuid primary key references auth.users(id) on delete cascade);
create table fv_private.episodes (episode_key text primary key);
create table public.fv_comments (
 id uuid primary key default gen_random_uuid(),
 episode_key text not null references fv_private.episodes(episode_key),
 parent_id uuid references public.fv_comments(id) on delete cascade,
 author_id uuid not null references auth.users(id) on delete cascade,
 alias text not null check(char_length(alias) between 2 and 50),
 body text not null check(char_length(body) between 1 and 1200),
 created_at timestamptz not null default now(),
 hidden boolean not null default false
);
create index fv_comments_episode_idx on public.fv_comments(episode_key, created_at);
create index fv_comments_author_idx on public.fv_comments(author_id,created_at);
create table public.fv_casting (
 id uuid primary key default gen_random_uuid(),
 title text not null check(char_length(title) between 2 and 150),
 description text not null check(char_length(description) between 1 and 4000),
 characters text[] not null check(cardinality(characters) between 1 and 30),
 status text not null default 'draft' check(status in ('draft','open','closed')),
 created_at timestamptz not null default now()
);
create table public.fv_applications (
 id uuid primary key default gen_random_uuid(),
 casting_id uuid not null references public.fv_casting(id) on delete restrict,
 applicant_id uuid not null references auth.users(id) on delete cascade,
 alias text not null check(char_length(alias) between 2 and 80),
 contact text not null check(char_length(contact) between 3 and 200),
 character text not null check(char_length(character) between 1 and 150),
 sample_url text not null check(char_length(sample_url) between 10 and 1000),
 consent boolean not null check(consent),
 created_at timestamptz not null default now(),
 unique(casting_id,applicant_id,character)
);
create index fv_application_author_idx on public.fv_applications(applicant_id,created_at);
create or replace function public.fv_is_admin() returns boolean
 language sql stable security definer set search_path='' as $$
 select exists(select 1 from fv_private.admins where user_id=(select auth.uid()))
 $$;
revoke all on function public.fv_is_admin() from public;
grant execute on function public.fv_is_admin() to anon,authenticated;
alter table public.fv_comments enable row level security;
alter table public.fv_casting enable row level security;
alter table public.fv_applications enable row level security;
revoke all on public.fv_comments,public.fv_casting,public.fv_applications from public,anon,authenticated;
-- Public readers cannot retrieve identity UUID or casting applications.
grant select(id,episode_key,parent_id,alias,body,created_at,hidden) on public.fv_comments to anon, authenticated;
grant update(hidden), delete on public.fv_comments to authenticated;
create policy fv_comments_read on public.fv_comments for select to anon,authenticated using (not hidden or (select public.fv_is_admin()));
create policy fv_comments_admin_hide on public.fv_comments for update to authenticated using ((select public.fv_is_admin())) with check ((select public.fv_is_admin()));
create policy fv_comments_admin_delete on public.fv_comments for delete to authenticated using ((select public.fv_is_admin()));
grant select on public.fv_casting to anon, authenticated;
grant insert(title,description,characters,status), update(title,description,characters,status) on public.fv_casting to authenticated;
create policy fv_casting_read on public.fv_casting for select to anon,authenticated using (status='open' or status='closed' or (select public.fv_is_admin()));
create policy fv_casting_admin_create on public.fv_casting for insert to authenticated with check ((select public.fv_is_admin()));
create policy fv_casting_admin_edit on public.fv_casting for update to authenticated using ((select public.fv_is_admin())) with check ((select public.fv_is_admin()));
grant select(id,casting_id,alias,contact,character,sample_url,consent,created_at), delete on public.fv_applications to authenticated;
create policy fv_applications_admin_read on public.fv_applications for select to authenticated using ((select public.fv_is_admin()));
create policy fv_applications_admin_delete on public.fv_applications for delete to authenticated using ((select public.fv_is_admin()));
-- No direct insert to public comments or applications; the RPCs enforce validation and rate limits.
create or replace function public.fv_post_comment(p_episode text,p_parent uuid,p_alias text,p_body text) returns uuid
 language plpgsql security definer set search_path='' as $$
 declare uid uuid:=auth.uid(); result uuid; parentrow record;
 begin
 if uid is null then raise exception 'Debes iniciar una sesión de visitante'; end if;
 p_alias:=btrim(coalesce(p_alias,'')); p_body:=btrim(coalesce(p_body,''));
 if char_length(p_alias) not between 2 and 50 or char_length(p_body) not between 1 and 1200 then raise exception 'Alias o comentario fuera de longitud'; end if;
 if p_alias ~* '(@|https?://|[0-9]{7,})' or p_body ~* '([A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}|[0-9]{8,})' then raise exception 'No publiques datos de contacto'; end if;
 if not exists(select 1 from fv_private.episodes where episode_key=p_episode) then raise exception 'Capítulo desconocido'; end if;
 perform pg_advisory_xact_lock(hashtextextended(uid::text,1));
 if (select count(*) from public.fv_comments where author_id=uid and created_at>now()-interval '1 minute')>=3 then raise exception 'Espera antes de publicar otro comentario'; end if;
 if (select count(*) from public.fv_comments where author_id=uid and created_at>now()-interval '24 hours')>=30 then raise exception 'Límite diario de comentarios'; end if;
 if p_parent is not null then
  select episode_key,parent_id,hidden into parentrow from public.fv_comments where id=p_parent;
  if not found or parentrow.episode_key<>p_episode or parentrow.hidden or parentrow.parent_id is not null then raise exception 'Respuesta inválida: solo se permite responder al comentario principal del mismo capítulo'; end if;
 end if;
 insert into public.fv_comments(episode_key,parent_id,author_id,alias,body) values(p_episode,p_parent,uid,p_alias,p_body) returning id into result;
 return result;
 end $$;
revoke all on function public.fv_post_comment(text,uuid,text,text) from public,anon;
grant execute on function public.fv_post_comment(text,uuid,text,text) to authenticated;
create or replace function public.fv_apply_casting(p_casting uuid,p_alias text,p_contact text,p_character text,p_sample text,p_consent boolean) returns uuid
 language plpgsql security definer set search_path='' as $$
 declare uid uuid:=auth.uid(); result uuid; castingrow record;
 begin
 if uid is null then raise exception 'Debes iniciar una sesión de visitante';end if;
 p_alias:=btrim(coalesce(p_alias,''));p_contact:=btrim(coalesce(p_contact,''));p_character:=btrim(coalesce(p_character,''));p_sample:=btrim(coalesce(p_sample,''));
 if p_consent is distinct from true or char_length(p_alias) not between 2 and 80 or char_length(p_contact) not between 3 and 200 or char_length(p_character) not between 1 and 150 or char_length(p_sample) not between 10 and 1000 or p_sample !~* '^https://[^[:space:]]+$' then raise exception 'Revisa los datos y el consentimiento';end if;
 perform pg_advisory_xact_lock(hashtextextended(uid::text,2));
 if (select count(*) from public.fv_applications where applicant_id=uid and created_at>now()-interval '24 hours')>=5 then raise exception 'Límite diario de candidaturas'; end if;
 select status,characters into castingrow from public.fv_casting where id=p_casting for share;
 if not found or castingrow.status<>'open' or not (p_character=any(castingrow.characters)) then raise exception 'Audición cerrada o personaje no disponible';end if;
 insert into public.fv_applications(casting_id,applicant_id,alias,contact,character,sample_url,consent) values(p_casting,uid,p_alias,p_contact,p_character,p_sample,true) returning id into result;
 return result;
 end $$;
revoke all on function public.fv_apply_casting(uuid,text,text,text,text,boolean) from public,anon;
grant execute on function public.fv_apply_casting(uuid,text,text,text,text,boolean) to authenticated;
-- Catálogo inicial de capítulos: se completa con las rutas reales existentes.
insert into fv_private.episodes(episode_key) values
 ('Bakuman/CAPITULO1.html'),
 ('Hamefura/CAPITULO1.html'),
 ('Hamefura/CAPITULO2.html'),
 ('Hamefura/CAPITULO3.html'),
 ('Hamefura/CAPITULO4.html'),
 ('Hamefura/CAPITULO5.html'),
 ('Hamefura/CAPITULO6.html'),
 ('Hamefura/CAPITULO7.html'),
 ('Hamefura/CAPITULO8.html'),
 ('Hamefura/CAPITULO9.html'),
 ('Corpse-Party/CAPITULO1.html'),
 ('ANOTHER/CAPITULO1.html'),
 ('ANOTHER/CAPITULO2.html'),
 ('ANOTHER/CAPITULO3.html'),
 ('ANOTHER/CAPITULO4.html'),
 ('ANOTHER/CAPITULO5.html'),
 ('ANOTHER/CAPITULO6.html'),
 ('ANOTHER/CAPITULO7.html'),
 ('ANOTHER/CAPITULO8.html'),
 ('PHANTOM/CAPITULO1.html'),
 ('PHANTOM/CAPITULO2.html'),
 ('PHANTOM/CAPITULO3.html'),
 ('PHANTOM/CAPITULO4.html'),
 ('PHANTOM/CAPITULO5.html'),
 ('YBC/OVA1.html'),
 ('YBC/OVA2.html'),
 ('WZ/CAPITULO1.html'),
 ('WZ/CAPITULO2.html'),
 ('WZ/CAPITULO3.html'),
 ('WZ/CAPITULO4.html'),
 ('WZ/CAPITULO5.html'),
 ('WZ/CAPITULO6.html'),
 ('WZ/CAPITULO7.html'),
 ('WZ/CAPITULO8.html'),
 ('WZ/CAPITULO9.html'),
 ('WZ/CAPITULO10.html'),
 ('WZ/CAPITULO11.html'),
 ('WZ/CAPITULO12.html'),
 ('KOTOURA-SAN/CAPITULO1.html'),
 ('KOTOURA-SAN/CAPITULO2.html'),
 ('KOTOURA-SAN/CAPITULO3.html'),
 ('KOTOURA-SAN/CAPITULO4.html'),
 ('KOTOURA-SAN/CAPITULO5.html'),
 ('KOTOURA-SAN/CAPITULO6.html'),
 ('KOTOURA-SAN/CAPITULO7.html'),
 ('KOTOURA-SAN/CAPITULO8.html'),
 ('KOTOURA-SAN/CAPITULO9.html'),
 ('KOTOURA-SAN/CAPITULO10.html'),
 ('KOTOURA-SAN/CAPITULO11.html'),
 ('KOTOURA-SAN/CAPITULO12.html'),
 ('JT/CAPITULO1.html'),
 ('JT/CAPITULO2.html'),
 ('JT/CAPITULO3.html'),
 ('JT/CAPITULO4.html'),
 ('JT/CAPITULO5.html'),
 ('JT/CAPITULO6.html'),
 ('JT/CAPITULO7.html'),
 ('JT/CAPITULO8.html'),
 ('JT/CAPITULO9.html'),
 ('JT/CAPITULO10.html'),
 ('JT/CAPITULO11.html'),
 ('JT/CAPITULO12.html'),
 ('KONOSUBA/CAPITULO1.html'),
 ('KONOSUBA/CAPITULO2.html'),
 ('KONOSUBA/CAPITULO3.html'),
 ('KONOSUBA/CAPITULO4.html'),
 ('KONOSUBA/CAPITULO5.html'),
 ('KONOSUBA/CAPITULO6.html'),
 ('KONOSUBA/CAPITULO7.html'),
 ('KONOSUBA/CAPITULO8.html'),
 ('KONOSUBA/CAPITULO9.html'),
 ('KONOSUBA/CAPITULO10.html'),
 ('KONOSUBA/OVA1.html'),
 ('TGK/CAPITULO1.html'),
 ('TGK/CAPITULO2.html'),
 ('TGK/CAPITULO3.html'),
 ('TGK/CAPITULO4.html'),
 ('TGK/CAPITULO5.html'),
 ('TGK/CAPITULO6.html'),
 ('TGK/CAPITULO7.html'),
 ('TGK/CAPITULO8.html'),
 ('TGK/CAPITULO9.html'),
 ('TGK/CAPITULO10.html'),
 ('TGK/CAPITULO11.html'),
 ('TGK/CAPITULO12.html'),
 ('TGK/CAPITULO13.html'),
 ('ZMK/PELICULA.html'),
 ('SNN/PELICULA.html')
on conflict do nothing;
commit;
