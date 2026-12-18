# SPEC 07 — Catálogo de juegos y leaderboard en Supabase

> **Status:** Aprobado
> **Depends on:** SPEC 05, SPEC 06
> **Date:** 2026-12-18
> **Objective:** Crear en Supabase la tabla `games`, que sustituye al array estático `GAMES`, y la tabla `scores`, que sustituye a `av_scores` y a `seededScores`, para que el Salón de la Fama y la ficha de cada juego muestren un ranking real alimentado por las partidas guardadas.

## Por qué existe esta spec

El catálogo vive en el array `GAMES` de `lib/games.ts`, las puntuaciones se guardan en `localStorage` (`av_scores`) y ningún ranking las lee.
El Salón de la Fama y la ficha muestran `seededScores`, una tabla inventada con nombres falsos.
La SPEC 05 dejó listos los clientes de Supabase y la SPEC 06 trajo el primer juego real (Asteroids), así que ya hay puntuaciones de verdad que merecen un ranking.
Catálogo y puntuaciones van en la misma spec porque `scores.game_id` depende de `games.id`.

## Scope

**In:**

- Tabla `public.games` con todos los campos actuales de `Game`, incluidos `best` y `plays` como columnas con los valores de hoy, y una columna `position` para el orden.
- Seed de los 8 juegos actuales con los mismos valores que `GAMES`.
- Tabla `public.scores` (`game_id`, `name`, `score`, `created_at`).
- Vista `public.leaderboard`: la mejor marca de cada nombre por juego, con `rank`.
- RLS:
  - `games`: SELECT público y ninguna escritura.
  - `scores`: SELECT público e INSERT para `anon` y `authenticated`, con checks en la base de datos.
  - `leaderboard`: vista con `security_invoker = true`.
- Migraciones aplicadas con `apply_migration` del MCP de Supabase y guardadas con el mismo SQL en `supabase/migrations/0001_games.sql` y `supabase/migrations/0002_scores.sql`.
- Tipos generados con `generate_typescript_types` del MCP en `lib/supabase/database.types.ts`.
  - `lib/supabase/server.ts` y `lib/supabase/client.ts` pasan a tiparse con `Database`.
- `lib/supabase/public.ts`: cliente sin cookies (`createClient` de `@supabase/supabase-js` con la publishable key) para lecturas públicas dentro de `'use cache'`.
- `lib/games.ts`:
  - Se eliminan `GAMES`, `PLAYERS`, `seededScores` y `ScoreRow`.
  - Se mantienen los tipos `Game`, `GameCategory`, `GameColor` y `GameEngine`, y la constante `CATS`.
- `lib/games-data.ts` (`import "server-only"`): `getGames()` y `getGame(id)` leen de Supabase con `'use cache'`, `cacheTag('games')` y `cacheLife('hours')`.
- `lib/scores.ts`: `getLeaderboard(gameId, limit)` lee de la vista `leaderboard` con `'use cache'`, `cacheTag('scores')` y `cacheLife('minutes')`.
- `lib/score-actions.ts` (`"use server"`): Server Action `saveScore({ gameId, score, name })`:
  - Valida que `name` cumple `^[A-Z0-9_]{1,10}$`.
  - Valida que `score` es entero entre 0 y 9 999 999.
  - Valida que el juego existe y tiene `engine`.
  - Inserta con `lib/supabase/server.ts` y llama a `updateTag('scores')`.
  - Devuelve `saved`, `invalid` o `error`, nunca lanza.
- Solo los juegos con `engine` (hoy, Asteroids) guardan puntuación.
- Modal "FIN DEL JUEGO" (`components/game-player.tsx`):
  - Juegos con motor: el botón GUARDAR PUNTUACIÓN llama a `saveScore`.
    - Mientras guarda muestra "GUARDANDO…" y el botón queda desactivado.
    - Con `invalid` muestra "INICIALES NO VÁLIDAS · A-Z 0-9 _".
    - Con `error` muestra "NO SE PUDO GUARDAR · REINTENTA" y el botón vuelve a estar activo.
    - Con `saved` muestra el toast actual "▸ PUNTUACIÓN GUARDADA_".
  - Juegos mock: sin input ni botón GUARDAR; se muestra "DEMO · ESTE JUEGO AÚN NO GUARDA PUNTUACIONES". JUGAR DE NUEVO y VOLVER AL VAULT se mantienen.
- Se elimina `appendScore`, el tipo `SavedScore` y la clave `av_scores` de `lib/session.ts`.
- Lectura del catálogo desde Supabase en todas las pantallas que hoy usan `GAMES`:
  - Home (`app/page.tsx`): los 6 primeros por `position`.
  - Biblioteca: `app/games/page.tsx` pasa `games` como prop a `components/library-browser.tsx`.
  - Ficha y partida: `app/games/[id]/page.tsx` y `app/games/[id]/play/page.tsx`, incluido `generateStaticParams`.
  - Salón: `app/salon/page.tsx` pasa `games` y los rankings a `components/hall-of-fame.tsx`.
- Ranking de la ficha (`/games/[id]`): top 10 de `leaderboard` para ese juego.
- Salón de la Fama (`/salon`): top 12 de `leaderboard` por pestaña, para todos los juegos.
  - Podio con los 3 primeros; un hueco sin datos muestra "—" en nombre y puntuación.
  - Sin filas, la tabla muestra "SIN PUNTUACIONES TODAVÍA" (los mocks siempre).
  - Fila "TU MEJOR MARCA EN <JUEGO>":
    - Se consulta desde el navegador con `lib/supabase/client.ts` en la vista `leaderboard` filtrando por `game_id` y `name = user.name`.
    - Muestra su `rank`, puntuación y fecha reales.
    - Se oculta si no hay sesión o si ese nombre no tiene puntuación en ese juego.
- Fecha del ranking: `created_at` formateada como `dd/mm/aaaa` (`es-ES`).
- "Mejor global" y "Partidas" de la ficha siguen mostrando las columnas `best` y `plays`.
- `app/error.tsx`: pantalla "VAULT FUERA DE LÍNEA" con botón REINTENTAR, para cuando falla la lectura del catálogo o del ranking.
- Revisión visual con `/frontend-design` y el Playwright MCP a 1440px y 390px.

**Out of scope (for future specs):**

- Supabase Auth, `proxy.ts` y sustitución de `av_user`.
- Anti-trampas: verificación de la puntuación en servidor, firma de partidas, rate limiting o captcha.
- Moderación, borrado o edición de puntuaciones; panel de administración.
- Edición del catálogo desde la app (altas, bajas, cambios de juegos).
- `best` y `plays` calculados a partir de `scores`.
- Rankings por periodo (semanal, mensual) y paginación más allá del top.
- Actualización en tiempo real (Supabase Realtime).
- Migrar a Supabase las puntuaciones que ya existan en `av_scores` de algún navegador.
- Guardar puntuación en los juegos mock.
- Nuevos juegos reales (Tetris, Arkanoid).
- Fallback a un catálogo estático si Supabase no responde.
- Tests automatizados (no hay framework de tests configurado).

## Modelo de datos

Tabla `games` (`supabase/migrations/0001_games.sql`):

```sql
create table public.games (
  id               text primary key,          -- 'asteroids', 'bloque-buster', …
  title            text not null,
  short_description text not null,
  long_description  text not null,
  category         text not null check (category in ('ARCADE','PUZZLE','SHOOTER','VERSUS')),
  cover            text not null,              -- clase CSS: 'cover-rocas'
  color            text not null check (color in ('cyan','magenta','yellow','green')),
  best             integer not null default 0, -- estadística de escaparate
  plays            text not null default '0',  -- '12.4K'
  engine           text check (engine in ('asteroids')), -- null = juego mock
  position         integer not null unique
);
-- RLS activado; policy SELECT para anon y authenticated; sin policies de escritura.
-- Seed: los 8 juegos de GAMES con position 1..8 en el orden actual.
```

Tabla `scores` y vista `leaderboard` (`supabase/migrations/0002_scores.sql`):

```sql
create table public.scores (
  id         bigint generated always as identity primary key,
  game_id    text not null references public.games(id) on delete cascade,
  name       text not null check (name ~ '^[A-Z0-9_]{1,10}$'),
  score      integer not null check (score between 0 and 9999999),
  created_at timestamptz not null default now()
);
create index scores_game_score_idx on public.scores (game_id, score desc);
-- RLS activado:
--   SELECT para anon y authenticated: using (true)
--   INSERT para anon y authenticated: with check (el juego existe y engine is not null)

create view public.leaderboard with (security_invoker = true) as
select game_id, name, score, created_at,
       row_number() over (partition by game_id order by score desc, created_at asc) as rank
from (
  select distinct on (game_id, name) game_id, name, score, created_at
  from public.scores
  order by game_id, name, score desc, created_at asc
) best;
```

Tipos de la app:

```ts
// lib/games.ts — el tipo Game no cambia de forma; se mapea desde la fila
export type Game = {
  id: string;
  title: string;
  short: string; // ← short_description
  long: string; // ← long_description
  cat: GameCategory; // ← category
  cover: string;
  color: GameColor;
  best: number;
  plays: string;
  engine?: GameEngine; // ← engine (null → undefined)
};

// lib/games-data.ts — solo servidor
export async function getGames(): Promise<Game[]>; // orden por position
export async function getGame(id: string): Promise<Game | undefined>;

// lib/scores.ts
export type LeaderboardRow = {
  rank: number;
  name: string;
  score: number;
  date: string;
}; // date: 'dd/mm/aaaa'
export async function getLeaderboard(
  gameId: string,
  limit: number,
): Promise<LeaderboardRow[]>;

// lib/score-actions.ts
export type SaveScoreInput = { gameId: string; score: number; name: string };
export type SaveScoreResult =
  { status: "saved" } | { status: "invalid" } | { status: "error" };
export async function saveScore(
  input: SaveScoreInput,
): Promise<SaveScoreResult>;

// lib/supabase/public.ts — sin cookies, apto para 'use cache'
export function createPublicClient(): SupabaseClient<Database>;
```

Convenciones:

- Columnas en `snake_case` en la base de datos; el mapeo a `Game` vive solo en `lib/games-data.ts`.
- `lib/supabase/public.ts` solo se usa para lecturas públicas (`games`, `leaderboard`), nunca para escribir.
- `cookies()` y `lib/supabase/server.ts` nunca se llaman dentro de una función con `'use cache'`.
- Los tags de caché son exactamente `'games'` y `'scores'`.
- `cacheLife('hours')` para el catálogo y `cacheLife('minutes')` para el ranking. El ranking se invalida al guardar con `updateTag`; el perfil corto cubre inserts hechos fuera de la app.
- Las validaciones de `saveScore` replican los `check` de la tabla: la base de datos es la última barrera.
- Empates en el ranking: gana la marca más antigua (`created_at asc`).

## Plan de implementación

1. Autenticar el MCP de Supabase si hace falta. Aplicar la migración `0001_games` con `apply_migration` (tabla, RLS, policy SELECT y seed de los 8 juegos) y guardar el mismo SQL en `supabase/migrations/0001_games.sql`. Verificación: `execute_sql` con `select id, position from games order by position` devuelve los 8 juegos en el orden de `GAMES`.
2. Aplicar `0002_scores` (tabla, índice, RLS, policies y vista `leaderboard`) y guardar `supabase/migrations/0002_scores.sql`. Verificación: `get_advisors` de seguridad sin avisos sobre estas tablas o la vista; un INSERT de prueba como `anon` en `bloque-buster` falla y en `asteroids` funciona (y se borra después).
3. Generar `lib/supabase/database.types.ts` con `generate_typescript_types` y tipar `server.ts` y `client.ts` con `Database`. Verificación: `npm run build` y `npm run lint` pasan.
4. Leer en `node_modules/next/dist/docs/` las guías de `use-cache`, `cacheTag`, `updateTag` y `error.js`. Crear `lib/supabase/public.ts`. Crear `lib/games-data.ts` con `getGames()` y `getGame()`, manteniendo de momento `GAMES` en `lib/games.ts`. Verificación: `npm run build` pasa.
5. Migrar a `getGames()`/`getGame()` la home, la biblioteca (`games` como prop de `LibraryBrowser`), la ficha, la partida (y sus `generateStaticParams`) y el Salón (`games` como prop de `HallOfFame`). Eliminar `GAMES`. Verificación: todas las pantallas muestran los mismos juegos que antes.
6. Crear `app/error.tsx` con "VAULT FUERA DE LÍNEA" y REINTENTAR. Verificación: con una URL de Supabase inválida en `.env.local`, `npm run dev` muestra la pantalla de error en `/games`.
7. Crear `lib/scores.ts` con `getLeaderboard()`. Sustituir `seededScores` en la ficha (top 10) y en el Salón (top 12 por juego, pasado como prop), con el estado vacío y el podio con "—". Eliminar `seededScores`, `PLAYERS` y `ScoreRow`.
8. Crear `lib/score-actions.ts` con `saveScore()`. Conectar el modal de `game-player.tsx`: estados GUARDANDO / inválido / error / guardado para juegos con motor y aviso DEMO para mocks. Eliminar `appendScore`, `SavedScore` y `av_scores` de `lib/session.ts`. Verificación: una partida de Asteroids guardada aparece en `/games/asteroids` y en `/salon` sin recargar el servidor.
9. Fila "TU MEJOR MARCA" del Salón con la consulta desde el navegador a `leaderboard`.
10. Revisión visual con `/frontend-design` y el Playwright MCP: `/salon` con datos y vacío, `/games/asteroids` con ranking, el modal en sus estados (guardando, error, guardado, DEMO) y la pantalla de error, a 1440px y 390px.

## Criterios de aceptación

- [ ] `npm run build` termina sin errores.
- [ ] `npm run lint` termina sin errores.
- [ ] `supabase/migrations/0001_games.sql` y `supabase/migrations/0002_scores.sql` existen y su contenido coincide con las migraciones aplicadas (`list_migrations`).
- [ ] La tabla `games` contiene 8 filas con los mismos títulos, categorías, portadas, colores, `best` y `plays` que tenía `GAMES`.
- [ ] Solo la fila `asteroids` tiene `engine` no nulo.
- [ ] `lib/games.ts` ya no exporta `GAMES`, `seededScores` ni `ScoreRow`, y ningún archivo los importa.
- [ ] `lib/session.ts` ya no exporta `appendScore` ni `SavedScore`, y el código no menciona `av_scores`.
- [ ] La home, la biblioteca, la ficha y el Salón muestran los mismos 8 juegos en el mismo orden que antes de la spec.
- [ ] Los filtros y la búsqueda de la biblioteca funcionan igual que antes.
- [ ] Como `anon`, un INSERT en `scores` con `game_id = 'bloque-buster'` es rechazado por RLS.
- [ ] Como `anon`, un INSERT con `name = 'px kai'` o `score = -1` es rechazado por los `check`.
- [ ] Como `anon`, no se puede hacer UPDATE ni DELETE en `scores` ni ninguna escritura en `games`.
- [ ] Guardar una partida de Asteroids con iniciales `TEST_01` añade una fila a `scores`, y `/games/asteroids` y `/salon` (pestaña ASTEROIDS) la muestran sin reiniciar el servidor.
- [ ] Guardar dos partidas con el mismo nombre muestra una sola fila en el ranking, con la puntuación más alta.
- [ ] Con iniciales vacías o con espacios, el modal muestra "INICIALES NO VÁLIDAS · A-Z 0-9 _" y no se inserta nada.
- [ ] Mientras se guarda, el botón muestra "GUARDANDO…" y no se puede pulsar otra vez.
- [ ] Si el insert falla, el modal muestra "NO SE PUDO GUARDAR · REINTENTA" y el botón vuelve a estar activo.
- [ ] El modal de un juego mock no tiene input ni botón GUARDAR y muestra "DEMO · ESTE JUEGO AÚN NO GUARDA PUNTUACIONES".
- [ ] La ficha de un juego muestra como máximo 10 filas, ordenadas de mayor a menor puntuación, con fecha `dd/mm/aaaa`.
- [ ] El Salón muestra como máximo 12 filas por pestaña y el podio con los 3 primeros.
- [ ] Un juego sin puntuaciones muestra "SIN PUNTUACIONES TODAVÍA" en la ficha y en el Salón, y el podio muestra "—".
- [ ] Con sesión `TEST_01` y una puntuación guardada en Asteroids, la fila "TU MEJOR MARCA EN ASTEROIDS" muestra su rango, puntuación y fecha reales.
- [ ] Sin sesión, o con un nombre sin puntuaciones en ese juego, la fila "TU MEJOR MARCA" no aparece.
- [ ] "Mejor global" y "Partidas" de la ficha muestran los valores de las columnas `best` y `plays`.
- [ ] Con Supabase inaccesible, `/games` muestra "VAULT FUERA DE LÍNEA" con el botón REINTENTAR.
- [ ] Ninguna función con `'use cache'` llama a `cookies()` ni importa `lib/supabase/server.ts`.
- [ ] La consola del navegador no muestra errores ni avisos de hidratación en `/`, `/games`, `/games/asteroids`, `/games/asteroids/play` ni `/salon`.

## Decisiones

- **Sí:** una sola spec para catálogo y leaderboard. `scores.game_id` depende de `games.id` y la validación "solo juegos con motor" lee `games.engine`.
- **No:** dos specs separadas. La tabla `games` sola no aporta nada visible.
- **Sí:** Server Action con la publishable key + RLS con checks para insertar. No hace falta una clave secreta y la base de datos impone las reglas aunque alguien salte la app.
- **No:** `SUPABASE_SECRET_KEY` y cliente admin. Añade una clave secreta sin necesidad mientras no haya auth.
- **No:** insertar desde el navegador. Sin validación de servidor y con mensajes de error peor controlados.
- **Sí:** solo los juegos con `engine` guardan puntuación, impuesto también por RLS. Las puntuaciones de los mocks suben solas y ensuciarían el ranking.
- **Sí:** migraciones con el MCP y el mismo SQL versionado en `supabase/migrations/`. El esquema queda en el repo sin instalar la Supabase CLI.
- **No:** solo MCP sin archivos, ni Supabase CLI local.
- **Sí:** tipos generados en `lib/supabase/database.types.ts`. La SPEC 05 los aplazó hasta que hubiera tablas; ya las hay.
- **Sí:** `best` y `plays` como columnas con los valores semilla. Son estadísticas de escaparate y los mocks seguirían mostrando 0 si se derivaran.
- **No:** derivarlos de `scores`, ni un modelo híbrido.
- **Sí:** estado vacío para los rankings sin datos y eliminar `seededScores`. Nada en la plataforma queda inventado.
- **No:** mantener `seededScores` para los mocks, ni ocultar los mocks en el Salón.
- **Sí:** una fila por nombre con su mejor marca (vista `leaderboard`). Un jugador no puede llenar el top con sus propias partidas.
- **No:** listar todas las partidas sin agrupar.
- **Sí:** vista SQL con `security_invoker = true` y no una función RPC. Se consulta como una tabla y respeta la RLS de `scores`.
- **Sí:** eliminar `av_scores` y la fila "TU MEJOR MARCA" leída de `scores` por nombre. Una sola fuente de verdad.
- **No:** mantener `av_scores` como copia local.
- **Sí:** `'use cache'` con `cacheTag('games')` y `cacheTag('scores')`, y `updateTag('scores')` al guardar. Las páginas se prerenderizan y el ranking se actualiza en cuanto se guarda una partida (read-your-own-writes).
- **Sí:** cliente sin cookies en `lib/supabase/public.ts`. Next prohíbe `cookies()` dentro de `'use cache'`, y el `createClient()` de servidor de la SPEC 05 lo usa.
- **No:** lectura dinámica en cada visita. Más latencia y sin prerender.
- **Sí:** lecturas del catálogo en `lib/games-data.ts` con `server-only`, separadas de `lib/games.ts`. Next no permite funciones `'use cache'` en un módulo que importan Client Components, y `LibraryBrowser` importa `CATS`. Decidido durante la implementación (paso 4).
- **No:** mover los tipos y `CATS` a otro archivo, ni mover `CATS` a `library-browser.tsx`.
- **Sí:** `cacheLife` explícito (`hours` catálogo, `minutes` ranking), como recomienda la documentación de Next. Decidido durante la implementación (paso 4).
- **No:** perfil `default` implícito ni `max` en ambos.
- **Sí:** `app/error.tsx` con REINTENTAR y sin catálogo de respaldo. Duplicar `GAMES` como fallback haría divergir los datos.
- **Sí:** iniciales `^[A-Z0-9_]{1,10}$`, validadas en la Server Action y en el `check` de la tabla. Coincide con el input actual (mayúsculas, máx. 10).
- **Sí:** tope de puntuación en 9 999 999. Es un límite de cordura contra valores absurdos, no un anti-trampas.
- **No:** anti-trampas en esta spec. Requiere validar la partida en servidor y merece su propia spec.
- **Sí:** aviso DEMO en el modal de los mocks, sin input. No promete una acción que no existe.
- **No:** botón deshabilitado.
- **Sí:** la fila "TU MEJOR MARCA" se consulta desde el navegador. El nombre de sesión vive en `localStorage` (`av_user`) y el servidor no lo conoce.
- **Sí:** empates resueltos por la marca más antigua. Es el criterio arcade clásico y da un orden estable.

## Riesgos

| Riesgo                                                                                       | Mitigación                                                                                                                                          |
| -------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| El MCP de Supabase requiere autenticación antes de aplicar migraciones                       | Paso 1 empieza autenticando el MCP (`authenticate` / `complete_authentication`).                                                                    |
| Cualquiera puede insertar puntuaciones falsas llamando a la API con la publishable key       | RLS limita a juegos con motor y los `check` acotan nombre y puntuación. El anti-trampas queda fuera de scope y documentado.                         |
| `cookies()` dentro de `'use cache'` falla en runtime aunque `next build` pase                | Cliente `lib/supabase/public.ts` sin cookies para lecturas; criterio de aceptación específico.                                                      |
| `next build` depende de Supabase (`generateStaticParams` y prerender leen la base de datos)  | Si Supabase no responde el build falla de forma visible. El README ya documenta las variables y `npm run supabase:check` sirve para diagnosticarlo. |
| Una vista sin `security_invoker` salta la RLS de `scores`                                    | `with (security_invoker = true)` en la migración y revisión con `get_advisors`.                                                                     |
| `updateTag` no refresca el Salón o la ficha si las lecturas no llevan el tag                 | Tags exactos `'games'` y `'scores'` documentados en Convenciones; criterio de aceptación de "sin reiniciar el servidor".                            |
| Las APIs de caché o de `error.js` de Next 16.5 difieren de lo conocido                       | Paso 4 obliga a leer `node_modules/next/dist/docs/` antes de escribir código.                                                                       |
| El mapeo `snake_case` → `Game` introduce errores sutiles (p. ej. `engine` null vs undefined) | Mapeo centralizado en `lib/games-data.ts` y criterio de que las pantallas muestran los mismos juegos que antes.                                          |

## Qué **no** entra en esta spec

- Supabase Auth y sustitución de `av_user`.
- Anti-trampas, rate limiting y moderación de puntuaciones.
- Edición del catálogo desde la app.
- `best` y `plays` calculados.
- Rankings por periodo, paginación y tiempo real.
- Migración de `av_scores` existentes.
- Puntuaciones de juegos mock.
- Nuevos juegos reales.
- Catálogo de respaldo estático.
- Tests automatizados.

Cada uno de estos puntos, si llega, va en su propia spec.
