-- Dúo · esquema de la base de datos (Supabase / Postgres)
-- Solo dos personas pueden entrar: las que se unen con el código de invitación.

create extension if not exists pgcrypto;

-- ---------- Pareja ----------
create table if not exists public.members (
  id uuid primary key references auth.users(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 24),
  color text not null default '#2c4a7a' check (color ~ '^#[0-9a-fA-F]{6}$'),
  created_at timestamptz not null default now()
);

create table if not exists public.settings (
  id int primary key default 1 check (id = 1),
  invite_code text not null,
  both_color text not null default '#7b1e2e' check (both_color ~ '^#[0-9a-fA-F]{6}$')
);

create or replace function public.is_member() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.members where id = auth.uid());
$$;

create or replace function public.join_couple(code text, display_name text, pick_color text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'Inicia sesión primero'; end if;
  if exists (select 1 from public.members where id = auth.uid()) then return; end if;
  if (select count(*) from public.members) >= 2 then raise exception 'La pareja ya está completa'; end if;
  if not exists (select 1 from public.settings where invite_code = code) then raise exception 'Código incorrecto'; end if;
  insert into public.members (id, name, color)
  values (auth.uid(), left(trim(display_name), 24), case when pick_color ~ '^#[0-9a-fA-F]{6}$' then pick_color else '#2c4a7a' end);
end $$;

-- ---------- Rutinas (planes con frecuencia) ----------
create table if not exists public.routines (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(title) between 1 and 80),
  who uuid references public.members(id) on delete set null,   -- null = los dos
  target int not null default 1 check (target between 1 and 99),
  n int not null default 1 check (n between 1 and 12),
  unit text not null default 'm' check (unit in ('d','w','m')),
  note text check (char_length(note) <= 140),
  start_at timestamptz not null default now(),
  created_by uuid default auth.uid(),
  created_at timestamptz not null default now()
);
create table if not exists public.routine_marks (
  id uuid primary key default gen_random_uuid(),
  routine_id uuid not null references public.routines(id) on delete cascade,
  at timestamptz not null default now(),
  by uuid default auth.uid()
);

-- ---------- Cosas que hacer (una vez o repetibles) ----------
create table if not exists public.todos (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(title) between 1 and 80),
  repeatable boolean not null default false,
  note text check (char_length(note) <= 140),
  done_at timestamptz,          -- solo para las de una vez
  done_by uuid,
  created_by uuid default auth.uid(),
  created_at timestamptz not null default now()
);
create table if not exists public.todo_marks (
  id uuid primary key default gen_random_uuid(),
  todo_id uuid not null references public.todos(id) on delete cascade,
  at timestamptz not null default now(),
  by uuid default auth.uid()
);

-- ---------- Lo que quiero ----------
create table if not exists public.wishes (
  id uuid primary key default gen_random_uuid(),
  owner uuid not null default auth.uid() references public.members(id) on delete cascade,
  kind text not null check (kind in ('captura','foto','enlace','texto')),
  title text not null check (char_length(title) between 1 and 80),
  note text check (char_length(note) <= 200),
  url text check (url is null or url ~ '^https://'),
  image_path text,
  created_at timestamptz not null default now()
);
-- Reservas secretas: cada uno solo ve las suyas, así el dueño del deseo nunca sabe si está reservado
create table if not exists public.wish_reservations (
  wish_id uuid not null references public.wishes(id) on delete cascade,
  by uuid not null default auth.uid(),
  created_at timestamptz not null default now(),
  primary key (wish_id, by)
);

-- ---------- Pelis y series ----------
create table if not exists public.movies (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(title) between 1 and 80),
  kind text not null default 'peli' check (kind in ('peli','serie')),
  note text check (char_length(note) <= 140),
  proposed_by uuid default auth.uid(),
  seen_at timestamptz,
  created_at timestamptz not null default now()
);
create table if not exists public.movie_ratings (
  movie_id uuid not null references public.movies(id) on delete cascade,
  user_id uuid not null default auth.uid(),
  stars int not null check (stars between 1 and 5),
  primary key (movie_id, user_id)
);

-- ---------- Foto del día y toques ----------
create table if not exists public.daily_photos (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references public.members(id) on delete cascade,
  day date not null,
  path text not null,
  created_at timestamptz not null default now(),
  unique (user_id, day)
);
create table if not exists public.pokes (
  id uuid primary key default gen_random_uuid(),
  from_id uuid not null default auth.uid(),
  at timestamptz not null default now()
);

-- ¿He subido ya mi foto de ese día? (para desbloquear la del otro)
create or replace function public.has_posted(d date) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.daily_photos where user_id = auth.uid() and day = d);
$$;

-- Quién ha subido ya la foto de un día (sin enseñar la foto): para el «Eва ya ha subido la suya»
create or replace function public.who_posted(d date) returns setof uuid
language sql stable security definer set search_path = public as $$
  select user_id from public.daily_photos where day = d and public.is_member();
$$;

-- ---------- Reglas de acceso ----------
alter table public.members enable row level security;
alter table public.settings enable row level security;
alter table public.routines enable row level security;
alter table public.routine_marks enable row level security;
alter table public.todos enable row level security;
alter table public.todo_marks enable row level security;
alter table public.wishes enable row level security;
alter table public.wish_reservations enable row level security;
alter table public.movies enable row level security;
alter table public.movie_ratings enable row level security;
alter table public.daily_photos enable row level security;
alter table public.pokes enable row level security;

create policy members_read on public.members for select using (public.is_member());
create policy members_update_self on public.members for update using (id = auth.uid()) with check (id = auth.uid());
create policy settings_read on public.settings for select using (public.is_member());
create policy settings_update on public.settings for update using (public.is_member()) with check (public.is_member());

create policy routines_all on public.routines for all using (public.is_member()) with check (public.is_member());
create policy routine_marks_all on public.routine_marks for all using (public.is_member()) with check (public.is_member());
create policy todos_all on public.todos for all using (public.is_member()) with check (public.is_member());
create policy todo_marks_all on public.todo_marks for all using (public.is_member()) with check (public.is_member());
create policy movies_all on public.movies for all using (public.is_member()) with check (public.is_member());

create policy wishes_read on public.wishes for select using (public.is_member());
create policy wishes_insert on public.wishes for insert with check (public.is_member() and owner = auth.uid());
create policy wishes_update on public.wishes for update using (owner = auth.uid()) with check (owner = auth.uid());
create policy wishes_delete on public.wishes for delete using (owner = auth.uid());

create policy res_read on public.wish_reservations for select using (by = auth.uid());
create policy res_insert on public.wish_reservations for insert with check (
  public.is_member() and by = auth.uid()
  and not exists (select 1 from public.wishes w where w.id = wish_id and w.owner = auth.uid()));
create policy res_delete on public.wish_reservations for delete using (by = auth.uid());

create policy ratings_read on public.movie_ratings for select using (public.is_member());
create policy ratings_write on public.movie_ratings for insert with check (public.is_member() and user_id = auth.uid());
create policy ratings_update on public.movie_ratings for update using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy ratings_delete on public.movie_ratings for delete using (user_id = auth.uid());

create policy photos_read on public.daily_photos for select using (
  public.is_member() and (user_id = auth.uid() or public.has_posted(day)));
create policy photos_insert on public.daily_photos for insert with check (public.is_member() and user_id = auth.uid());
create policy photos_update on public.daily_photos for update using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy photos_delete on public.daily_photos for delete using (user_id = auth.uid());

create policy pokes_read on public.pokes for select using (public.is_member());
create policy pokes_insert on public.pokes for insert with check (public.is_member() and from_id = auth.uid());

-- ---------- Almacén de fotos (privado) ----------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('photos', 'photos', false, 8388608, array['image/jpeg','image/png','image/webp'])
on conflict (id) do nothing;

-- daily/<día>/<usuario>-<x>.jpg  ·  wishes/<usuario>/<x>.jpg
create or replace function public.photo_visible(obj_name text, obj_owner text) returns boolean
language plpgsql stable security definer set search_path = public as $$
declare parts text[] := string_to_array(obj_name, '/');
begin
  if not public.is_member() then return false; end if;
  if parts[1] = 'wishes' then return true; end if;
  if parts[1] = 'daily' then
    if obj_owner = auth.uid()::text then return true; end if;
    begin
      return public.has_posted(parts[2]::date);
    exception when others then return false;
    end;
  end if;
  return false;
end $$;

create policy photos_bucket_read on storage.objects for select
  using (bucket_id = 'photos' and public.photo_visible(name, owner_id));
create policy photos_bucket_insert on storage.objects for insert
  with check (bucket_id = 'photos' and public.is_member()
    and ((storage.foldername(name))[1] = 'wishes' and (storage.foldername(name))[2] = auth.uid()::text
      or (storage.foldername(name))[1] = 'daily'));
create policy photos_bucket_delete on storage.objects for delete
  using (bucket_id = 'photos' and owner_id = auth.uid()::text);

-- ---------- Tiempo real ----------
alter publication supabase_realtime add table
  public.members, public.routines, public.routine_marks, public.todos, public.todo_marks,
  public.wishes, public.wish_reservations, public.movies, public.movie_ratings,
  public.daily_photos, public.pokes;

-- ---------- Foto sorpresa (aplicado como migración aparte) ----------
-- settings.photo_from (10:00), photo_to (19:00), photo_hours (4)
-- private.photo_window(d): hora de inicio al azar por día, estable para los dos (md5 del día + código)
-- public.photo_status(d): 'antes' | 'abierta' | 'cerrada' (solo revela la hora cuando ya ha llegado)
-- private.photo_open(d): la política de subida solo deja insertar dentro de la ventana de 4 h
-- Las funciones auxiliares viven en el esquema private (no expuesto por la API).

-- ---------- Cambios del 2 de diciembre (aplicados como migraciones) ----------
-- photo_open_all_day: la foto del día se puede subir en cualquier momento del día (hora de España).
-- push_notifications: tabla push_subscriptions (cada uno solo ve las suyas), claves VAPID y secreto en Vault,
--   disparadores en pokes / daily_photos / wishes que llaman a la función notify (supabase/functions/notify),
--   public.push_test() para un aviso de prueba y un cron horario 'duo-tick' (10:00 rutinas, 21:00 y 23:00 foto).
-- daily_photo_retake_once: columna attempt (1 o 2), único (user_id, day, attempt); se puede repetir la foto una vez
--   y las fotos ya no se pueden borrar (todas quedan en Recuerdos).
-- counters_and_chat: counters + counter_events (Recuento), messages (chat diario; solo se escribe en el día de hoy,
--   se archiva por día), aviso push 'message', tablas añadidas al tiempo real.

-- Migraciones spotify_now_playing + spotify_extra_columns: tablas spotify_status, spotify_history (lectura para la pareja),
-- spotify_tokens y spotify_pending (solo servidor), members.music_alerts, settings.spotify_client_id, cron duo-spotify cada minuto.

-- Migración nosotros_features (2 dic): settings.together_since; tablas moods, countdowns, places, moments, songs,
-- letters + letter_bodies (el texto solo se lee al abrirla: RPC open_letter; se crean con create_letter),
-- notes (el destinatario solo ve las entregadas; note_seen). Fotos de la historia en photos/moments/.
-- Avisos: triggers mood/letter/letter_opened/note; el tick horario reparte notas a las 9, fechas redondas,
-- cuentas atrás (9:00 hoy, 21:00 mañana) y cartas que ya se pueden abrir.
-- places_kind: places.kind 'city' (ciudad, uso principal) | 'spot' (sitio concreto, otro color).
-- countdowns_monthly: countdowns.monthly (mesversario el día 1 de cada mes). Mapas con teselas de OpenStreetMap.
-- day_starts_at_4am: el «día de Dúo» va de 4:00 a 4:00 (private.today_es, photo_open, photo_status, messages.day).
-- Lo hecho entre 0:00 y 4:00 del 2 dic se pasó al 1 dic. photo_visible usa el día de la fila de la foto.
-- moods_with_time: moods ahora guarda cada cambio (id propio, varias filas por día con su hora `at`).
-- Resumen mensual en PDF generado en el dispositivo (js/resumen.js, jsPDF + Nunito con cirílico).
-- deliver_note_on_open: public.deliver_note_today() entrega la nota del día al abrir la app (si no ha llegado ya);
-- el aviso «nota nueva» solo se manda cuando la deja la otra persona o el reloj de las 9:00.
-- journal_app (Pétalo, /duo/diario/): journal_settings (qué se comparte, recordatorio, ubicación), journal_entries
-- (un registro por apartado y día con su marca «shared»), habits + habit_checks, journal_photos (photos/journal/<uid>/…),
-- journal_push (avisos propios de Pétalo). RPC journal_set_share. El reloj horario manda el recordatorio de escribir.
-- photo_reactions_and_recs: messages.kind ('text'|'reaction') + messages.photo_id (reacciones a la foto del día, salen en el chat);
-- tabla recs (recomendaciones con notas, estado, nota y comentario) + avisos rec / rec_done / rec_reply. 30 filtros de foto.

-- 2026-12-02: daily_photos sin límite (attempt >= 1, photo_attempt_ok = max+1); journal_entries kinds gym/bike;
-- journal_settings.hidden; journal_tokens + journal_new_token() para el atajo de pasos (función petalo-import);
-- duo_notify_mood solo avisa si el ánimo es de hoy.
-- 2026-12-03: journal_custom (apartados propios, kind 'c_<id>'), journal_admins + journal_admin_settings()
-- (panel de control: cambia qué apartados salen a cada uno; no lee entradas ni cambia lo que comparte otra persona).
-- 2026-12-03: journal_folders (privadas, shared opcional; el panel puede verlas y crearlas, no compartirlas) y journal_saves
-- (vídeos; función petalo-save con sesión o con el código del atajo).
-- 2026-12-03: messages.reply_to (responder a un mensaje concreto).
-- 2026-12-04: note_edit(p_id, p_body): editar notas propias sin leer.
-- 2026-12-04: games (por turnos, solo mueve quien tiene el turno) y game_scores (récords); avisos game/game_move.
-- 2026-12-04: memo_cards (fotos propias para Memoria, en moments/memo/).
-- activo (/duo/activo/): activo_settings (activa la app para esa cuenta), activo_buttons, activo_protein, activo_weights,
-- activo_daysize, activo_moves, activo_foods (base de datos de alimentos y platos con etiqueta por 100 y raciones), activo_log (lo apuntado, con los valores calculados). Todas solo para su dueño (RLS own_*). El gimnasio se guarda en journal_entries (kind 'gym'), igual que Pétalo.
-- fuerza (/duo/fuerza/): fuerza_settings (sexo para el nivel, share, share_level; solo su dueño), fuerza_custom (ejercicios propios),
-- fuerza_sets (series: kg, reps, vol = kg × reps, pct = nivel calculado al apuntar). La pareja lee las series si share (private.fuerza_shares).
-- members.notify_games / notify_music: quien juega o escucha decide si al otro le llegan sus avisos (private.notify_trigger y función spotify).
-- 2026-12-10: wish_reservations.bought/bought_at/put_away; wishes.gifted_at/gifted_by + wish_gifted(); gift_ideas (lista privada).
