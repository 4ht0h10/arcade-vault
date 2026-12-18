-- SPEC 07 — Puntuaciones y leaderboard.
-- Sustituye a av_scores (localStorage) y a seededScores.

create table public.scores (
  id         bigint generated always as identity primary key,
  game_id    text not null references public.games (id) on delete cascade,
  name       text not null check (name ~ '^[A-Z0-9_]{1,10}$'),
  score      integer not null check (score between 0 and 9999999),
  created_at timestamptz not null default now()
);

comment on table public.scores is 'Partidas guardadas. Solo juegos con engine (impuesto por RLS).';

create index scores_game_score_idx on public.scores (game_id, score desc);

alter table public.scores enable row level security;

create policy "scores: lectura pública"
  on public.scores
  for select
  to anon, authenticated
  using (true);

create policy "scores: insertar en juegos con motor"
  on public.scores
  for insert
  to anon, authenticated
  with check (
    exists (
      select 1
      from public.games g
      where g.id = game_id
        and g.engine is not null
    )
  );

-- Sin policies de UPDATE/DELETE: las puntuaciones no se editan ni se borran desde la app.

-- Mejor marca de cada nombre por juego, con su rango.
-- Empates: gana la marca más antigua.
create view public.leaderboard
  with (security_invoker = true)
as
select
  game_id,
  name,
  score,
  created_at,
  row_number() over (partition by game_id order by score desc, created_at asc) as rank
from (
  select distinct on (game_id, name) game_id, name, score, created_at
  from public.scores
  order by game_id, name, score desc, created_at asc
) best;

comment on view public.leaderboard is 'Mejor marca por (game_id, name) con rank. security_invoker: respeta la RLS de scores.';

grant select on public.leaderboard to anon, authenticated;
