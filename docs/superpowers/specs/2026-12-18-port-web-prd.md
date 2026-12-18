# PRD — Space Cadet Pinball Web (móvil + PWA)

**Fecha:** 2026-12-18
**Estado:** aprobado (2026-12-18)
**Base de código:** https://github.com/k4zmu2a/SpaceCadetPinball (licencia MIT, último commit revisado: 2024-08-21)

---

## 1. Resumen

Un port web del motor de Space Cadet Pinball (la decompilación de *3D Pinball for Windows – Space Cadet*), compilado a WebAssembly, que:

- se juega en el navegador de escritorio **y en el móvil con controles táctiles**;
- se puede **instalar como app (PWA)** y funciona **sin conexión**;
- **no incluye ni sirve ningún archivo con copyright**: cada usuario aporta sus propios archivos del juego, que se guardan solo en su navegador;
- se publica en abierto para que lo use cualquiera.

## 2. Por qué

- El único port web conocido (fork de *alula*) está basado en el código de **septiembre de 2021** y no se actualiza desde noviembre de 2021. El upstream ha seguido avanzando hasta agosto de 2024.
- Ese port sirve los archivos del juego de Microsoft. Queremos una versión **publicable sin redistribuir nada con copyright**.
- Ningún port existente está pensado para el **móvil** (táctil, vertical, pantalla completa) ni se puede **instalar y usar sin conexión**.

## 3. Objetivos, no-objetivos y anti-objetivos

### Objetivos
1. Jugabilidad idéntica a la del upstream actual: misma física, puntuación y misiones.
2. Una partida completa se juega cómodamente en un móvil de gama media (2021 en adelante) a 60 fps estables.
3. La primera vez, un usuario que tiene los archivos está jugando en menos de 1 minuto. Las siguientes veces, en menos de 3 segundos.
4. Después de la primera visita, la app funciona sin conexión.
5. Soporte de los datos de **3D Pinball (Windows)** y de **Full Tilt! Pinball** (mesa Space Cadet, con sus resoluciones altas).
6. Los cambios al código C++ se aíslan (`#ifdef __EMSCRIPTEN__` y archivos nuevos de plataforma) para poder **traer cambios del upstream con facilidad**.

### No-objetivos (v1)
- Clasificación online, cuentas o sincronización entre dispositivos.
- Las otras mesas de Full Tilt (Dragon's Keep, Skullduggery): el motor no las soporta.
- Control por inclinación del móvil (acelerómetro).
- Multijugador online. El multijugador local por turnos del original sí funciona.
- Idiomas del juego que necesitan fuentes externas (árabe, hebreo, chino, japonés, coreano…). Quedan para una versión posterior.

### Anti-objetivos (fracaso aunque "funcione")
- Servir, empaquetar o enlazar archivos del juego con copyright.
- Cambiar la física o las reglas del juego.
- Que el móvil se sienta como un port de escritorio (botones diminutos, menús de ImGui inutilizables, retraso al tocar).
- Publicidad, tracking o recogida de datos personales.
- Romper las builds de escritorio del upstream.

## 4. Usuarios y casos de uso

| Usuario | Situación | Qué necesita |
|---|---|---|
| Nostálgico con un Windows XP antiguo o su CD | Tiene la carpeta `Pinball` | Arrastrar la carpeta o un ZIP y jugar |
| Jugador móvil | Juega en ratos sueltos, a veces sin conexión | Instalar en la pantalla de inicio, abrir y jugar al momento |
| Jugador de escritorio | Teclado | Las teclas de siempre (Z, /, espacio…) y pantalla completa |
| Dueño de Full Tilt! | Tiene el CD con `CADET.DAT` | Gráficos en alta resolución |
| Usuario sin archivos | Llega por un enlace | Explicación clara de dónde se consiguen legalmente. Sin enlaces a descargas no oficiales |

## 5. Experiencia de usuario

### 5.1 Primera visita (sin datos)

```
┌───────────────────────────────────────┐
│  SPACE CADET PINBALL · Web            │
│                                       │
│  Para jugar necesitas los archivos    │
│  originales del juego.                │
│                                       │
│  ┌─────────────────────────────────┐  │
│  │  Arrastra aquí la carpeta        │  │
│  │  "Pinball" o un .zip             │  │
│  │      [ Elegir archivos ]         │  │
│  │      [ Elegir carpeta ]          │  │
│  └─────────────────────────────────┘  │
│                                       │
│  ¿Dónde los consigo?  ▸               │
│  Tus archivos no salen de tu          │
│  dispositivo.                         │
└───────────────────────────────────────┘
```

- **Formas de aportar los archivos:**
  - arrastrar y soltar una carpeta o varios archivos (escritorio);
  - `<input type="file" multiple>`, que en móvil abre el gestor de archivos;
  - `<input webkitdirectory>` para elegir una carpeta (escritorio y Android);
  - **un ZIP**, que se descomprime en el navegador. En iOS es la vía más práctica.
- **Validación**, antes de guardar nada:
  - Los nombres se comparan sin distinguir mayúsculas y se ignoran las rutas: la carpeta puede venir anidada.
  - Se reconoce el **conjunto 3D Pinball** (`PINBALL.DAT` + `SOUND*.WAV` + `PINBALL.MID`) o el **conjunto Full Tilt** (`CADET.DAT` + subcarpeta `SOUND/` con WAV y MID o MDS). También `DEMO.DAT` de la demo de Full Tilt.
  - Se comprueba la cabecera del `.DAT` para descartar archivos erróneos.
  - Si faltan sonidos o música, se avisa y se deja jugar igualmente.
- **Resultado:** una pantalla de "Listo" que dice qué versión se ha detectado y lleva a jugar.
- **"¿Dónde los consigo?"** explica las fuentes legales: carpeta `C:\Program Files\Windows NT\Pinball` de Windows XP, CD de XP/2000/ME/98, Microsoft Plus! 95 y CD de Full Tilt! Pinball. No enlaza descargas.
- Si el navegador lo permite, se pide almacenamiento persistente (`navigator.storage.persist()`).

### 5.2 Visitas siguientes
Se abre directamente el juego. Los datos vienen de IndexedDB. No se muestra ninguna pantalla intermedia salvo un indicador de carga breve.

### 5.3 Pantalla de juego — móvil

El original es horizontal: la mesa a la izquierda y el panel de puntuación a la derecha, sobre un lienzo de 640×480 en 3D Pinball o mayor en Full Tilt.

**Vertical:** el panel de puntuación se recoloca encima de la mesa y la mesa ocupa el resto, a la máxima escala que quepa.

```
┌──────────────┐
│ PUNTUACIÓN ☰ │  ← panel del juego reubicado + botón de menú
├──────────────┤
│              │
│    MESA      │
│              │
│              │
│ ◀ flip  flip▶│
│         [⏏]  │  ← lanzador
└──────────────┘
```

**Horizontal:** la disposición original, centrada y escalada, con bandas negras si sobra espacio.

**Pantalla completa:** con la API Fullscreen en Android y escritorio. En iPhone esa API no existe, así que la experiencia completa se consigue instalando la PWA (modo `standalone`).

### 5.4 Controles táctiles

| Gesto | Acción | Tecla original |
|---|---|---|
| Mantener la mitad izquierda | Flipper izquierdo | Z |
| Mantener la mitad derecha | Flipper derecho | / |
| Mantener el botón del lanzador (abajo a la derecha) y soltar | Lanzar la bola (cuanto más tiempo, más fuerte) | Espacio |
| Botones de nudge (izquierda, derecha, arriba), semitransparentes | Empujar la mesa | X / . / ↑ |
| Botón ☰ | Menú web (pausa) | F3 / Esc |

- **Multitáctil:** los dos flippers y el lanzador funcionan a la vez.
- **Latencia:** el toque se convierte en entrada del juego en el mismo fotograma. Se usa `touch-action: none` y se evitan el zoom y el scroll del navegador.
- **Vibración** al accionar los flippers, si el dispositivo lo admite (`navigator.vibrate`, que solo existe en Android). Se puede desactivar.
- **Opciones táctiles:** mostrar u ocultar los botones de nudge, cambiar el tamaño del botón del lanzador e intercambiar lados para zurdos.
- **Implementación:** las entradas se inyectan como las acciones de juego del motor (las que ya mapea el sistema de controles del upstream), no como teclas simuladas. Así los controles siguen funcionando aunque el usuario cambie las teclas.

### 5.5 Pantalla de juego — escritorio
- Las teclas del original y las reasignables del upstream.
- Mandos por la Gamepad API, si el SDL2 de Emscripten los entrega (es deseable, no obligatorio).
- El menú del juego de ImGui está disponible en escritorio. En móvil se oculta (`ShowMenu = false`) y lo sustituye el menú web.

### 5.6 Menú web (sustituye al de ImGui en móvil)
- Continuar y pausa (la partida se pausa sola al abrir el menú y al ocultarse la pestaña).
- Partida nueva y número de jugadores (1–4).
- Sonido y música: activar o desactivar, y volumen.
- Resolución y versión de datos cuando hay datos de Full Tilt (las opciones del upstream).
- Controles táctiles (5.4).
- Idioma del juego (de los soportados, ver §8) e idioma de la interfaz web.
- Puntuaciones máximas.
- Gestionar datos: ver qué datos hay, sustituirlos o borrarlos.
- Acerca de / aviso legal.

### 5.7 Ciclo de vida
- Si la pestaña se oculta o la app pasa a segundo plano, se pausa el juego, se silencia el audio y se guardan las opciones.
- Al volver, el juego queda en pausa hasta que el usuario toca "Continuar".
- La opción "Salir" del menú original no existe en la web. Se oculta.

## 6. Requisitos funcionales

| ID | Requisito | Prioridad |
|---|---|---|
| F1 | Compilar el upstream a WASM con Emscripten y SDL2 | Imprescindible |
| F2 | Bucle principal no bloqueante (ver §7.2) con el mismo ritmo de física (UPS) que en escritorio | Imprescindible |
| F3 | Importar y validar los datos (§5.1), incluido ZIP | Imprescindible |
| F4 | Guardar en IndexedDB los datos, las opciones y las puntuaciones | Imprescindible |
| F5 | Efectos de sonido (WAV) | Imprescindible |
| F6 | Música MIDI (3D Pinball) y MIDS convertida (Full Tilt) | Importante (se puede lanzar sin ella si bloquea) |
| F7 | Controles táctiles (§5.4) | Imprescindible |
| F8 | Disposición en vertical y horizontal (§5.3) | Imprescindible |
| F9 | Menú web en móvil (§5.6) | Imprescindible |
| F10 | PWA: manifest, iconos, service worker y funcionamiento sin conexión | Imprescindible |
| F11 | Pausa automática y guardado al ocultar la pestaña | Imprescindible |
| F12 | Interfaz web en español e inglés, según el idioma del navegador | Imprescindible |
| F13 | Avisar cuando haya una versión nueva ("Hay una actualización · Recargar") | Importante |
| F14 | Gamepad | Deseable |
| F15 | Vibración | Deseable |

## 7. Diseño técnico

### 7.1 Enfoques considerados

| Enfoque | Ventajas | Inconvenientes |
|---|---|---|
| **A. Fork del upstream y bucle con `emscripten_set_main_loop`** (elegido) | Rendimiento nativo, sin sobrecoste, código actual, cambios acotados | Hay que reestructurar `winmain::MainLoop` en una función por fotograma |
| B. Fork del upstream con `-sASYNCIFY` y un `emscripten_sleep` en el bucle | Muy pocos cambios en C++ | El WASM es más grande y más lento, y el ritmo de los fotogramas es peor en móviles de gama baja |
| C. Rebasar el fork de alula sobre el upstream | Parte del trabajo ya hecho | Tres años de divergencia con conflictos en el mismo bucle. Su planteamiento de servir los datos no nos sirve |
| D. Reescribir en TypeScript | — | Descartado: enorme y con riesgo de alterar la física |

**Decisión (mía; el usuario delegó el cómo):** A. Si la refactorización del bucle se complicara, B sirve como solución provisional para tener algo jugable antes (hito M1).

### 7.2 Bucle principal
- `winmain::MainLoop()` es hoy un `while (true)` que procesa eventos, actualiza la física a `UpdatesPerSecond`, dibuja a `FramesPerSecond` y espera de forma activa (`SpinThreshold`).
- Se extrae el cuerpo a `winmain::MainLoopIteration()`. En escritorio el `while` la llama tal cual. En web, `emscripten_set_main_loop(…, 0, 1)` la llama en cada `requestAnimationFrame`.
- En web se eliminan la espera activa y `SDL_Delay`. El acumulador de tiempo de la física se conserva, con un tope de pasos por fotograma para no entrar en espiral cuando la pestaña vuelve de segundo plano.
- El bucle de reinicio (`do { … restart … } while`, que se usa al cambiar el idioma o la fuente) se convierte en una función que reinicializa sin salir del bucle de Emscripten.

### 7.3 Gráficos
- Se mantiene el `SDL_Renderer` del upstream, que en Emscripten va sobre WebGL. El escalado usa `nearest`, como en el original.
- Canvas a pantalla completa con `devicePixelRatio`. El tamaño se recalcula al redimensionar o rotar.
- **Disposición en vertical:** en la presentación final (`render`/`fullscrn`), en lugar de copiar la pantalla virtual entera, se copian dos regiones a destinos distintos: la región de la mesa y la del panel. Las coordenadas de las regiones salen de los datos (tamaños de mesa por resolución en `fullscrn.cpp`) y se fijan durante el desarrollo con datos reales.
- Las conversiones de coordenadas de puntero (`fullscrn` → pantalla virtual) se ajustan para la disposición en vertical. Hacen falta para ImGui y para los toques.

### 7.4 Audio
- `-sUSE_SDL_MIXER=2` con `SDL2_MIXER_FORMATS=["mid"]` (los WAV no necesitan códec extra).
- **MIDI:** el SDL_mixer de Emscripten usa Timidity y necesita los instrumentos GUS montados en `/etc/timidity`.
  - Se usa un banco de instrumentos libre, **solo con los instrumentos que usan las pistas del juego**, para reducir el tamaño. Hay que verificar la licencia de redistribución (candidato: *freepats*).
  - Se descarga aparte y en diferido, y el service worker lo guarda en caché.
  - **Alternativa** si Timidity da problemas (calidad, tamaño o licencia): un sintetizador en JS con una SoundFont GM libre de licencia permisiva. La música se reproduciría desde JS, y el lado C++ solo avisaría de qué pista suena.
- **Desbloqueo del audio:** los navegadores (sobre todo Safari en iOS) exigen un gesto del usuario. El `AudioContext` se reanuda en el primer toque o tecla, que coincide con "Jugar".
- **iOS en modo silencio:** el audio web puede no sonar con el interruptor de silencio. Se documenta y no se intenta forzar.

### 7.5 Sistema de archivos y persistencia
| Ruta (MEMFS/IDBFS) | Contenido | Persistencia |
|---|---|---|
| `/data/` | Archivos del juego importados | IDBFS (IndexedDB) |
| ruta de `SDL_GetPrefPath` | `imgui_pb.ini` (opciones, controles, puntuaciones máximas) | IDBFS |
| `/etc/timidity/` | Instrumentos MIDI | Se descargan y los cachea el service worker |

- La búsqueda de datos (`pb::SelectDatFile`) apunta a `/data/`. Ya admite mayúsculas y minúsculas y la subcarpeta `SOUND` de Full Tilt.
- `FS.syncfs` se llama al guardar opciones, al terminar una partida (puntuaciones), en `visibilitychange`/`pagehide` y después de importar.
- Los datos importados se guardan sin modificar. "Borrar datos" vacía `/data/` y su almacén en IndexedDB.

### 7.6 Puente C++ ↔ JS
Funciones exportadas (`EMSCRIPTEN_KEEPALIVE` / `ccall`):
- `web_input(action, down)`: acciones táctiles (flippers, lanzador, nudges).
- `web_pause(bool)`, `web_new_game(players)`, `web_set_option(id, value)`, `web_get_state()` (para el menú web).
- `web_reload_data()`: tras importar o borrar datos.

Llamadas de C++ a JS (`EM_JS`):
- `web_on_ready`, `web_on_error(msg)`: sustituyen a `SDL_ShowSimpleMessageBox` en web.
- `web_on_game_state(state)`: para mostrar u ocultar los controles táctiles.

### 7.7 Capa web (shell)
- **Vite + TypeScript sin framework** (mi elección): es una interfaz pequeña y así se mantiene ligera.
- **PWA:** `vite-plugin-pwa` (Workbox) con precaché del shell, el WASM y los iconos. El banco de instrumentos se cachea en tiempo de ejecución. Las actualizaciones las aprueba el usuario (F13).
- `manifest.webmanifest`: `display: standalone`, `orientation: any`, iconos derivados de los del repo (`Icon_*.png`, del proyecto MIT) y color de tema oscuro.
- Descompresión de ZIP en el navegador con una librería pequeña (p. ej. `fflate`).
- i18n con dos diccionarios JSON (es, en).

### 7.8 Build y CI
- Fork en GitHub con una rama de trabajo. Los cambios web van en `Platform/Web/` y en bloques `#ifdef __EMSCRIPTEN__`.
- CMake con el toolchain de Emscripten. **Versión de emsdk fijada** en CI.
- Flags principales: `-sUSE_SDL=2 -sUSE_SDL_MIXER=2 -sSDL2_MIXER_FORMATS=["mid"] -sALLOW_MEMORY_GROWTH -lidbfs.js -sEXPORTED_RUNTIME_METHODS=[ccall,FS] -O3`. Son orientativos y se ajustan durante el desarrollo.
- GitHub Actions: compilar el WASM, compilar el shell, pasar los tests y desplegar en **GitHub Pages**.
- El build de escritorio del upstream sigue compilando en CI (Linux) para detectar si lo rompemos.

### 7.9 Presupuestos
| Métrica | Objetivo |
|---|---|
| WASM + JS + shell (gzip) | ≤ 3 MB |
| Banco MIDI (gzip, descarga diferida) | ≤ 5 MB |
| Arranque con datos guardados (móvil medio, segunda visita) | ≤ 3 s |
| Fotogramas en partida | 60 fps estables en un móvil de gama media de 2021 |
| Latencia de toque a flipper | ≤ 1 fotograma más que en escritorio |

### 7.10 Compatibilidad
- Chrome y Edge en Android y escritorio (últimas 2 versiones).
- Safari en iOS/iPadOS 16.4+ y macOS.
- Firefox de escritorio y Android.

## 8. Idiomas
- **Interfaz web:** español e inglés, según `navigator.language`, con cambio manual.
- **Textos del juego:** el upstream trae 24 idiomas. En v1 se ofrecen los que se pueden mostrar con la fuente integrada (alfabeto latino, incluido el español). Los que necesitan fuentes externas quedan fuera (ver No-objetivos).

## 9. Legal y privacidad
- La licencia MIT del upstream se mantiene, con el aviso de copyright, y nuestros cambios también son MIT.
- Aviso visible: "No afiliado a Microsoft. 3D Pinball y Space Cadet son marcas de sus propietarios. Este sitio no incluye ni distribuye archivos del juego."
- El repo y el sitio **no contienen** archivos del juego. Los tests no dependen de ellos (ver §10). `.gitignore` y una comprobación en CI impiden subir por error `*.DAT`, `*.WAV`, `*.MID` o `*.MDS`.
- **Privacidad:** los archivos del juego, las opciones y las puntuaciones no salen del dispositivo. Sin analítica ni cookies en v1 (mi elección).
- La licencia del banco de instrumentos MIDI se verifica y se incluye.

## 10. Calidad y pruebas
- **Unitarias del shell:** validación de conjuntos de archivos con archivos falsos que solo imitan cabeceras y nombres, extracción de ZIP con rutas anidadas y mayúsculas, i18n.
- **E2E con Playwright, sin datos reales:** arranque, pantalla de importación, rechazo de archivos inválidos, comportamiento sin datos, instalación del service worker y carga sin conexión del shell.
- **E2E con datos reales (local, opcional):** si existe `TEST_DATA_DIR` en la máquina del desarrollador, se importan los datos, se lanza una partida y se comprueba que hay fotogramas y no hay errores. Nunca corre en CI público.
- **Pruebas manuales por dispositivo** con datos reales: Android Chrome, iPhone Safari (en navegador e instalado), escritorio. Lista de comprobación: importar, jugar una partida completa, multitáctil, rotar, segundo plano, sin conexión, actualización.
- **Regresión de física:** el modo demo del juego (`TDemo`) se ejecuta un número fijo de pasos en escritorio y en web, y se compara la puntuación resultante. Así se comprueba que el port no altera la simulación. Si la demo usa números aleatorios sembrados con la hora, en ese test se fija la semilla.

## 11. Hitos

| Hito | Contenido | Criterio de "hecho" |
|---|---|---|
| **M0** Base | Fork, build de Emscripten en CI, shell vacío desplegado | Una página publicada carga el WASM y muestra "faltan datos" sin errores |
| **M1** Jugable en escritorio | Bucle `set_main_loop`, gráficos, teclado, carga desde `/data` | Partida completa con datos reales en Chrome de escritorio |
| **M2** Datos y persistencia | Importación (archivos, carpeta, ZIP), validación, IDBFS, opciones y puntuaciones | Recargar la página conserva datos, opciones y récords |
| **M3** Audio | Efectos, música MIDI y MIDS, desbloqueo de audio | Sonido y música en Chrome, Firefox y Safari |
| **M4** Móvil | Controles táctiles, disposición vertical y horizontal, menú web, pausa en segundo plano | Partida completa en Android y iPhone sin tocar un teclado |
| **M5** PWA | Manifest, service worker, sin conexión, aviso de actualizaciones | Instalada en Android e iOS, abre y juega en modo avión |
| **M6** Publicación | i18n, legal, rendimiento, test de regresión de física, README | Lista de comprobación de §10 superada en los tres tipos de dispositivo |

El plan detallado por tareas se escribe aparte, una vez aprobado este documento.

## 12. Riesgos

| Riesgo | Impacto | Mitigación |
|---|---|---|
| La refactorización del bucle introduce diferencias de timing en la física | Alto | Test de regresión con la demo (§10). Mismo acumulador de UPS |
| Licencia o tamaño del banco MIDI | Medio | Reducirlo a los instrumentos usados. Alternativa de sintetizador JS (§7.4). Si no, música desactivada en v1 |
| Rendimiento de `SDL_Renderer` sobre WebGL en móviles de gama baja | Medio | Medirlo en M1. Limitar FPS y UPS a 60 |
| Safari iOS: audio, borrado de almacenamiento, sin Fullscreen API | Medio | Desbloquear audio con un gesto, `storage.persist()` y recomendar instalar la PWA |
| Divergencia con el upstream | Bajo-medio | Cambios aislados. Rama que se rebasa sobre el upstream |
| Usuarios sin datos que piden "descarga" | Bajo | Página "¿Dónde los consigo?" clara. Ningún enlace no oficial |
| Error de coordenadas en la disposición vertical (puntero de ImGui) | Bajo | En móvil, ImGui oculto y menú web |

## 13. Métricas de éxito
Sin analítica en v1, así que se mide de forma cualitativa y manual:
- se juega una partida completa en los dispositivos de referencia sin errores;
- se cumplen los presupuestos de §7.9;
- el test de regresión de física pasa;
- no se reciben avisos legales en el repo publicado.

## 14. Decisiones tomadas por mí (para revisar)
1. Fork del upstream y bucle con `emscripten_set_main_loop`. Asyncify solo como solución provisional.
2. Shell en Vite + TypeScript sin framework, y `vite-plugin-pwa`.
3. Hosting en GitHub Pages con despliegue desde GitHub Actions.
4. Música con Timidity y un banco libre reducido. Alternativa: sintetizador JS.
5. Flippers en las dos mitades de la pantalla, lanzador en un botón y nudge con botones opcionales.
6. Menú de ImGui oculto en móvil y sustituido por un menú web.
7. Sin analítica ni cookies.
8. Idiomas del juego que necesitan fuentes externas fuera de v1.
9. Las otras mesas de Full Tilt quedan fuera (el motor no las soporta).

## 15. Decisiones del usuario
1. **Sin analítica** de ningún tipo.
2. **Hosting en la URL de GitHub Pages** (`https://<usuario>.github.io/<repo>/`), sin dominio propio. El shell debe funcionar bajo una subruta (`base` de Vite, `scope` y `start_url` del manifest relativos).
3. **Nombre:** "Space Cadet Pinball Web" como nombre provisional (mi elección). La cuenta de GitHub del fork está pendiente y no bloquea el trabajo.
