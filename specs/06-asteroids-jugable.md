# SPEC 06 — Asteroids jugable en la plataforma

> **Status:** Implementado  
> **Depends on:** SPEC 01, SPEC 02  
> **Date:** 2026-11-07  
> **Objective:** Portar el juego de `references/started-games/02-asteroids` a un motor TypeScript que se ejecuta en un canvas dentro de la pantalla CRT de `/games/asteroids/play`, que conserva su HUD original en el canvas y además envía sus datos al HUD y al modal de fin de partida de la plataforma.

## Por qué existe esta spec

Todos los juegos del catálogo son mocks: `/games/[id]/play` muestra una arena falsa y la puntuación sube con un `setInterval`.
Ya existe un Asteroids real en `references/started-games/02-asteroids` (canvas 800×600, `game.js` con globals y listeners en `window`), pero no se muestra en la plataforma.
Además `references/` está en `.gitignore`, así que el código del juego tiene que entrar en el repo.
Esta spec convierte ese juego en el primer juego real del Vault, sustituyendo al mock "ROCAS", sin tocar los demás juegos.

## Scope

**In:**

- Motor del juego portado a TypeScript en `lib/engines/asteroids.ts`, sin React ni dependencias:
  - Misma jugabilidad que `game.js`: física de la nave, envolvimiento toroidal, asteroides de 3 tamaños que se parten, puntos 20/50/100, 3 vidas con invencibilidad parpadeante al reaparecer, power-up de disparo triple (5 s), partículas y niveles (`3 + nivel` asteroides grandes).
  - Mundo lógico fijo de 800×600.
  - Sin globals de módulo: todo el estado vive dentro de la instancia creada por `createAsteroids`.
  - Listeners de teclado añadidos al crear y eliminados en `destroy()`.
  - `preventDefault` en `ArrowLeft`, `ArrowRight`, `ArrowUp` y `Space` para que la página no haga scroll, salvo cuando el foco está en un `input` o `textarea`.
  - HUD original dibujado en el canvas, igual que en `game.js`: `SCORE  <n>` arriba a la izquierda, `NIVEL <n>` centrado, iconos de vida arriba a la derecha y `3x  <s>s` en cian mientras dura el power-up, en blanco y `15px monospace`.
  - Sin el overlay "GAME OVER" del canvas: el fin de partida lo muestra el modal de la plataforma.
  - Paleta neón: nave cian, asteroides amarillos, balas magenta, power-up verde, partículas en el color del objeto destruido, con glow suave (`shadowBlur`).
- Estado inicial `ready`: el canvas muestra el campo de asteroides en movimiento sin nave; `Space` empieza la partida.
- Canvas escalado por CSS para llenar `.crt-screen` (que ya es 4:3), con resolución interna multiplicada por `devicePixelRatio`.
- `components/asteroids-screen.tsx` (Client Component): crea el motor en un `useEffect`, lo destruye al desmontar y reenvía los eventos del motor a `GamePlayer`.
- `components/game-player.tsx`:
  - Si `game.engine === "asteroids"`, renderiza `AsteroidsScreen` en lugar de `.game-arena` y no arranca el `setInterval` del mock.
  - Score, vidas y nivel del HUD de la plataforma vienen del motor y coinciden en todo momento con el HUD del canvas.
  - Nuevo `hud-stat` "Disparo", sólo para juegos con motor: `3X · 4.2s` en cian mientras dura el power-up, `—` si no.
  - Overlay en el CRT "PULSA ESPACIO PARA EMPEZAR" con los controles (`← → ROTAR · ↑ PROPULSAR · ESPACIO DISPARAR · P PAUSA`) mientras el motor está en `ready`.
  - Pausa con el botón PAUSA/REANUDAR, con las teclas `P` o `Escape`, y automática cuando la pestaña se oculta (`visibilitychange`). Muestra el overlay "EN PAUSA" existente. Reanudar sólo con botón o tecla, nunca automático.
  - Al quedarse sin vidas, el motor se detiene y se abre el modal "FIN DEL JUEGO" con la puntuación final y GUARDAR PUNTUACIÓN (`appendScore` en `av_scores`, como hoy).
  - El botón FIN detiene el motor y abre el mismo modal con la puntuación actual, que se puede guardar.
  - "JUGAR DE NUEVO" reinicia el motor y vuelve al estado `ready`.
  - Mientras el modal está abierto, las teclas del juego no actúan.
- Catálogo (`lib/games.ts`): la entrada `rocas` se sustituye por:
  - `id: "asteroids"`, `title: "ASTEROIDS"`, `engine: "asteroids"`.
  - `short` y `long` reescritos según lo que hace el juego real (sin OVNIs, con el power-up de disparo triple).
  - Mantiene `cat: "SHOOTER"`, `cover: "cover-rocas"`, `color: "yellow"`, `best` y `plays`.
  - Mantiene su posición en `GAMES`.
- Ficha `/games/asteroids`: la etiqueta "TECLADO / TÁCTIL" pasa a "TECLADO" para juegos con `engine`. El ranking sigue siendo `seededScores`.
- CSS del canvas (`.game-canvas`) y del overlay de inicio en `app/globals.css`.
- Revisión visual con `/frontend-design` y el Playwright MCP del proyecto a 1440px y 390px.

**Out of scope (for future specs):**

- Controles táctiles y botonera en pantalla.
- Tetris (`03-tetris`) y Arkanoid (`04-arkanoid`), y cualquier otro juego real.
- Sonido.
- Ranking real en la ficha o en el Salón de la Fama (sigue el mock); puntuaciones en Supabase.
- Cambios en los juegos mock: siguen con la arena falsa y el `setInterval`.
- Redirección de `/games/rocas` a `/games/asteroids` (pasa a 404).
- Nueva portada o arte para la tarjeta (se reutiliza `cover-rocas`).
- Cambios de jugabilidad respecto a `game.js` (velocidades, puntos, power-ups).
- Tests automatizados (no hay framework de tests configurado).

## Modelo de datos

No hay estructuras persistentes nuevas. `av_scores` mantiene su formato (`SavedScore` de `lib/session.ts`) con `game: "asteroids"`.

Catálogo:

```ts
// lib/games.ts
export type GameEngine = "asteroids";

export type Game = {
  // ...campos existentes
  engine?: GameEngine; // ausente = juego mock
};
```

Motor:

```ts
// lib/engines/asteroids.ts
export type AsteroidsState =
  "ready" | "playing" | "dead" | "paused" | "gameover";

export type AsteroidsSnapshot = {
  state: AsteroidsState;
  score: number;
  lives: number;
  level: number;
  tripleShot: number; // segundos restantes, redondeado a 0.1; 0 = inactivo
};

export type AsteroidsCallbacks = {
  onChange: (snapshot: AsteroidsSnapshot) => void; // sólo cuando algún campo cambia
  onGameOver: (score: number) => void;
};

export type AsteroidsEngine = {
  pause: () => void;
  resume: () => void;
  stop: () => void; // congela el motor (FIN o modal abierto)
  restart: () => void; // nueva partida en estado "ready"
  destroy: () => void; // cancela el rAF y quita los listeners
};

export function createAsteroids(
  canvas: HTMLCanvasElement,
  callbacks: AsteroidsCallbacks,
): AsteroidsEngine;
```

Componente:

```ts
// components/asteroids-screen.tsx
type AsteroidsScreenProps = {
  paused: boolean;
  over: boolean;
  runId: number; // cambia en "JUGAR DE NUEVO" → engine.restart()
  onChange: (snapshot: AsteroidsSnapshot) => void;
  onGameOver: (score: number) => void;
};
```

Convenciones:

- Constantes de `game.js` (`RADII`, `SPEEDS`, `POINTS`, `POWERUP_*`, `TRIPLE_SPREAD`) se copian con los mismos valores.
- Clases `Bullet`, `Asteroid`, `Ship`, `Particle`, `PowerUp` se mantienen, recibiendo el `ctx` en `draw(ctx)` en lugar de usar un global.
- `dt` limitado a 50 ms como en el original. Al reanudar, el primer frame usa `dt = 0`.
- La lógica de nivel del mock (`score % 2500`) no se aplica a juegos con motor: el nivel viene del motor.

## Plan de implementación

1. Añadir `GameEngine` y `engine?` al tipo `Game` y sustituir la entrada `rocas` por `asteroids` en `lib/games.ts`. Verificación: `npm run build` compila; la biblioteca, la home y el Salón muestran "ASTEROIDS"; `/games/asteroids/play` sigue con el mock.
2. Crear `lib/engines/asteroids.ts` portando `game.js`: clases, estado en la instancia, bucle rAF, listeners con limpieza, estado `ready`, `pause`/`resume`/`stop`/`restart`/`destroy`, `onChange` sólo con cambios y `onGameOver`. HUD original en el canvas, sin overlay "GAME OVER". Paleta neón. Verificación: `npm run build` y `npm run lint` pasan.
3. Crear `components/asteroids-screen.tsx` con el canvas `.game-canvas`, el escalado por `devicePixelRatio` y el ciclo de vida del motor. Añadir `.game-canvas` a `app/globals.css`.
4. Integrar en `components/game-player.tsx`: rama por `game.engine`, acción `sync` en el reducer que copia el snapshot, stat "Disparo", overlay "PULSA ESPACIO PARA EMPEZAR", pausa por teclas `P`/`Escape` y `visibilitychange`, FIN y game over abren el modal, "JUGAR DE NUEVO" reinicia. Verificación: una partida completa en `/games/asteroids/play` termina en el modal y la puntuación se guarda en `av_scores`.
5. Ficha `app/games/[id]/page.tsx`: etiqueta "TECLADO" para juegos con `engine`.
6. Revisión visual con `/frontend-design` y el Playwright MCP: capturas de `/games/asteroids/play` en `ready`, jugando, en pausa y con el modal, a 1440px y 390px; ajustar paleta, glow y overlay.

## Criterios de aceptación

- [x] `npm run build` termina sin errores.
- [x] `npm run lint` termina sin errores.
- [x] La consola del navegador no muestra errores ni avisos de hidratación en `/games/asteroids` ni en `/games/asteroids/play`.
- [x] Ningún archivo fuera de `references/` importa ni lee nada de `references/`.
- [x] La biblioteca, la home y el Salón de la Fama muestran "ASTEROIDS" y ya no muestran "ROCAS".
- [ ] `/games/rocas` devuelve la página 404.
- [x] La ficha `/games/asteroids` muestra la etiqueta "TECLADO" y no "TECLADO / TÁCTIL".
- [ ] La ficha de cualquier juego mock sigue mostrando "TECLADO / TÁCTIL".
- [x] Al entrar en `/games/asteroids/play` se ve el overlay "PULSA ESPACIO PARA EMPEZAR" sobre asteroides en movimiento y la puntuación es 0.
- [ ] `Space` empieza la partida y aparece la nave cian en el centro.
- [ ] `←` `→` rotan la nave, `↑` la propulsa y `Space` dispara balas magenta.
- [ ] Pulsar las flechas o `Space` no hace scroll en la página.
- [ ] El canvas llena la pantalla CRT a 1440px y a 390px sin deformarse y sin verse borroso.
- [ ] Destruir un asteroide grande, mediano y pequeño suma 20, 50 y 100 puntos en el HUD.
- [ ] Al perder una vida el HUD muestra un corazón menos y la nave reaparece parpadeando.
- [x] Al destruir todos los asteroides el nivel del HUD sube en 1.
- [ ] Al recoger el power-up, el stat "Disparo" muestra `3X · <segundos>` en cian, la nave dispara 3 balas y a los 5 s vuelve a `—`.
- [ ] El canvas dibuja `SCORE`, `NIVEL`, los iconos de vida y el indicador `3x` como en el juego original, con los mismos valores que el HUD de la plataforma.
- [ ] El canvas no dibuja el overlay "GAME OVER".
- [ ] El botón PAUSA, la tecla `P` y la tecla `Escape` pausan el juego y muestran "EN PAUSA"; el botón REANUDAR o `P` lo reanudan.
- [ ] Cambiar de pestaña pausa el juego y al volver sigue en pausa.
- [ ] Al perder la última vida se abre el modal "FIN DEL JUEGO" con la puntuación final.
- [ ] El botón FIN abre el modal con la puntuación actual y la nave deja de moverse.
- [ ] Con el modal abierto se pueden escribir espacios en el campo de iniciales y las teclas no mueven la nave.
- [ ] GUARDAR PUNTUACIÓN añade a `av_scores` una entrada con `game: "asteroids"` y la puntuación final.
- [ ] "JUGAR DE NUEVO" cierra el modal y vuelve al overlay "PULSA ESPACIO PARA EMPEZAR" con puntuación 0, 3 vidas y nivel 01.
- [x] Salir de `/games/asteroids/play` y volver a entrar varias veces no acelera el juego ni duplica disparos (listeners y rAF limpiados).
- [ ] `/games/bloque-buster/play` (y cualquier juego mock) sigue mostrando la arena falsa con la puntuación subiendo sola.

## Decisiones

- **Sí:** portar `game.js` a un motor TypeScript en `lib/engines/asteroids.ts`. Estado en la instancia, listeners que se limpian al desmontar y comunicación tipada con el HUD de React.
- **No:** iframe con el juego en `public/` y `postMessage`. Peor control del foco y de la pausa, y comunicación sin tipos.
- **No:** cargar `game.js` con `next/script`. Sus globals y listeners en `window` sobreviven a la navegación y se duplican al volver.
- **Sí:** `lib/engines/` y no `lib/games/`. `lib/games.ts` ya existe y una carpeta con el mismo nombre haría ambiguo `@/lib/games`.
- **Sí:** copiar el código al repo. `references/` está en `.gitignore`.
- **Sí:** sustituir el mock `rocas` por `asteroids`. Evita dos juegos de asteroides en la biblioteca.
- **No:** mantener `rocas` con sus textos, ni añadir Asteroids como juego nuevo.
- **No:** redirección de `/games/rocas`. El catálogo es mock y no hay enlaces externos que proteger.
- **Sí:** campo opcional `engine` en `Game`. Distingue juegos reales de mocks sin tocar los mocks; Tetris y Arkanoid añadirán su valor.
- **Sí:** mantener los dos HUD: el original dibujado en el canvas y el de la plataforma alimentado por el motor. Decisión del usuario: el juego se ve tal como es originalmente y el portal recibe los datos. El motor es la única fuente de verdad de ambos.
- **No:** quitar el HUD del canvas. Cambiaría el juego original.
- **Sí:** modal de la plataforma para el fin de partida, sin el overlay "GAME OVER" del canvas. El overlay dice "ESPACIO PARA REINICIAR", que choca con el modal y con "JUGAR DE NUEVO".
- **Sí:** stat "Disparo" en el HUD de la plataforma para el power-up, además del `3x` del canvas. El HUD del portal muestra los mismos datos que el del juego.
- **Sí:** `onChange` sólo cuando cambia algún campo. Evita 60 renders de React por segundo.
- **Sí:** los demás juegos siguen con la simulación actual. Cada juego real llega en su propia spec.
- **No:** marcar los mocks como "PRÓXIMAMENTE". Cambia más pantallas sin necesidad.
- **Sí:** solo teclado. La etiqueta de la ficha se ajusta a "TECLADO" para no prometer táctil.
- **No:** botonera táctil. Va en su propia spec.
- **Sí:** pausa por botón, `P`/`Escape` y automática al ocultar la pestaña; reanudar nunca es automático.
- **Sí:** mundo 800×600 escalado por CSS y nitidez con `devicePixelRatio`. La lógica no cambia y `.crt-screen` ya es 4:3.
- **No:** canvas fijo de 800×600. Se desborda en móvil.
- **Sí:** paleta neón (nave cian, asteroides amarillos, balas magenta, power-up verde). Encaja con la plataforma y con el color `yellow` del juego.
- **No:** blanco vectorial original.
- **Sí:** estado `ready` con overlay "PULSA ESPACIO PARA EMPEZAR". El jugador tiene el foco y ve los controles antes de jugar.
- **Sí:** FIN abre el modal y permite guardar la puntuación actual. Mismo comportamiento que el mock.
- **Sí:** el ranking de la ficha sigue siendo `seededScores`. El ranking real llega con la spec de puntuaciones en Supabase.
- **No:** cambios de jugabilidad. Esta spec sólo integra; el balance del juego no se toca.

## Riesgos

| Riesgo                                                                                | Mitigación                                                                                                                                 |
| ------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| `useEffect` se ejecuta dos veces en desarrollo (Strict Mode) y crea dos motores       | `destroy()` cancela el rAF y quita listeners; el efecto lo llama en su limpieza. Criterio de aceptación sobre entrar y salir varias veces. |
| `preventDefault` de `Space` impide escribir espacios en el campo de iniciales         | El motor ignora el evento si el foco está en `input`/`textarea` y está detenido con el modal abierto. Criterio de aceptación específico.   |
| El canvas se ve borroso al escalarlo                                                  | Resolución interna `800·dpr × 600·dpr` con `ctx.setTransform(dpr, …)`.                                                                     |
| `shadowBlur` en cada objeto baja los FPS en equipos lentos                            | Glow sólo en nave, balas y power-up si hay caídas; revisar en el paso 6.                                                                   |
| Re-renders del HUD a 60 fps                                                           | `onChange` sólo con cambios y `tripleShot` redondeado a 0.1 s.                                                                             |
| Al reanudar tras una pausa larga, el primer `dt` es enorme                            | `dt = 0` en el primer frame tras `resume()`, además del tope de 50 ms.                                                                     |
| El rAF sigue corriendo en pestaña oculta y el jugador muere sin verlo                 | Pausa automática con `visibilitychange`.                                                                                                   |
| Cache Components y prerender: el motor usa `window` y `document`                      | El motor sólo se crea dentro de `useEffect` de un Client Component; nada se ejecuta en servidor.                                           |
| El Playwright MCP no puede pulsar teclas de forma sostenida para probar la propulsión | Usar `browser_press_key` y `browser_run_code_unsafe` con `keyboard.down`/`up`; si no, verificación manual.                                 |

## Qué **no** entra en esta spec

- Controles táctiles.
- Tetris, Arkanoid u otros juegos reales.
- Sonido.
- Ranking real y puntuaciones en Supabase.
- Cambios en los juegos mock.
- Redirección de `/games/rocas`.
- Portada nueva.
- Cambios de jugabilidad.
- Tests automatizados.

Cada uno de estos puntos, si llega, va en su propia spec.
