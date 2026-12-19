# Lista de comprobación de lanzamiento — Space Cadet Pinball Web

Estado: **validado con los datos reales del juego en Chromium (escritorio y Pixel 7 emulado). Faltan las pruebas en dispositivos reales.**
Presupuestos medidos el 2026-12-18; validación con datos reales el 2026-12-19, sobre `main`.

## 1. Presupuestos medidos

| Medida | Presupuesto | Resultado | Estado |
|---|---|---|---|
| `web/dist` en gzip, sin `timidity/` | ≤ 3 MB | 0,95 MB (991 614 bytes). El WASM son 786 815 bytes | ✅ |
| Banco MIDI `timidity/` | no cuenta en el presupuesto: se descarga bajo demanda | 33 MB en disco; solo se descargan los patches que usan las canciones | ℹ️ |
| Carga del motor, Chromium headless con CPU ×4, sin datos | orientativo | 1.ª visita 359 ms; 2.ª visita 147 ms | ✅ orientativo |
| Arranque en segunda visita con datos, en un móvil de gama media | ≤ 3 s | — | ⛔ bloqueado: hacen falta datos y un dispositivo |
| FPS en partida, media de 60 s | ≥ 58 | — | ⛔ bloqueado: hacen falta datos y un dispositivo |
| Regresión de física, escritorio contra web (`TEST_DATA_DIR=… bash tools/physics-regression.sh`) | `MATCH` | `MATCH` con 2 000 pasos (27 500 puntos, bola 3) y con 20 000 pasos (1 136 250 puntos, bola 1) | ✅ |

Cómo se midió el tamaño:

```
cd web && npx vite build
cd dist && find . -type f ! -path './timidity/*' -exec sh -c 'gzip -9c "$1" | wc -c' _ {} \; | awk '{s+=$1} END {print s}'
```

## 2. Validación con los datos reales del juego

Hecha en Chromium con los archivos de una instalación original, que nunca entran en el repositorio. Las pruebas automáticas con datos solo se ejecutan en local: `TEST_DATA_DIR=/ruta/a/los/archivos npx playwright test`.

| Comprobación | Cómo | Estado |
|---|---|---|
| La partida arranca y el lanzador saca la bola (unos 6 s tras empezar llega la bola al carril) | `play-real-data.spec.ts` y capturas en escritorio, vertical y horizontal | ✅ |
| Flippers y lanzador con teclado | prueba con Playwright | ✅ |
| Efectos de sonido audibles | nivel RMS medido en el `AudioContext` | ✅ |
| Música audible; el deslizador baja el nivel; 🔇 lo deja en 0 y 🔊 lo recupera | `audio-real-data.spec.ts` | ✅ tras arreglar el fallo 1 |
| Partida completa hasta la puntuación máxima; el nombre se escribe en el campo web y sigue tras recargar, en escritorio | `play-real-data.spec.ts` | ✅ tras arreglar el fallo 2 |
| Lo mismo en un Pixel 7 emulado, tocando el campo | `high-score-phone-real-data.spec.ts` | ✅ tras arreglar el fallo 2 |
| Volúmenes cambiados en el menú web siguen tras una recarga normal; los jugadores se aplican con «Nueva partida» | `options-real-data.spec.ts` | ✅ tras arreglar los fallos 3 y 4 |
| Sin errores 404 al arrancar con datos | sondeo de respuestas | ✅ |
| Importar el instalador original `.msi`: los 64 archivos del juego salen idénticos byte a byte a los de `msiextract`, la partida arranca y los datos siguen tras recargar | `msi.spec.ts` con `TEST_MSI=/ruta/al/instalador.msi` | ✅ |

Fallos encontrados y arreglados:

1. **La música no sonaba.** `timidity.cfg` se escribía donde SDL_mixer no lo busca; ahora va a `/etc/timidity.cfg`.
2. **Las puntuaciones máximas se perdían al recargar.** El juego original solo las guarda al cerrarse (`pb::uninit`), y en la web no hay cierre ordenado. Ahora se guardan al terminar la partida, al cerrar cualquier diálogo del juego (el nombre se escribe después del fin de partida) y al guardar desde el shell.
3. **Las opciones cambiadas en el menú se perdían al recargar.** Solo se guardaban al ocultar la página, y la escritura en IndexedDB no termina antes de que el navegador descargue la página. Ahora el motor guarda y sincroniza en cuanto cambia una opción; las sincronizaciones se encolan para no solaparse.
4. **Un 30 % de volumen volvía como 29 %.** La conversión a la escala 0–128 del motor truncaba; ahora redondea en los dos sentidos.

## 3. Pruebas manuales en dispositivos

Plataformas: Android Chrome (P1), iPhone Safari en el navegador (P2) y como app instalada (P3), y escritorio con Chrome (P4), Firefox (P5) y Safari (P6).

| Prueba | P1 | P2 | P3 | P4 | P5 | P6 |
|---|---|---|---|---|---|---|
| Importar una carpeta | ☐ | ☐ | ☐ | ☐ | ☐ | ☐ |
| Importar archivos sueltos | ☐ | ☐ | ☐ | ☐ | ☐ | ☐ |
| Importar un ZIP | ☐ | ☐ | ☐ | ☐ | ☐ | ☐ |
| Importar el instalador original `.msi` | ☐ | ☐ | ☐ | ☐ | ☐ | ☐ |
| Partida completa, con sonido y música | ☐ | ☐ | ☐ | ☐ | ☐ | ☐ |
| Botón 🔊/🔇: silencia la música sin pausar, la canción sigue por donde iba al reactivarla y el silencio se recuerda al recargar | ☐ | ☐ | ☐ | ☐ | ☐ | ☐ |
| Multitáctil: los dos flippers a la vez, y un dedo que cruza la mitad | ☐ | ☐ | ☐ | — | — | — |
| Rotar entre vertical y horizontal | ☐ | ☐ | ☐ | — | — | — |
| Segundo plano a mitad de partida: vuelve en pausa y sin salto de bola | ☐ | ☐ | ☐ | ☐ | ☐ | ☐ |
| Las opciones y las puntuaciones máximas se conservan al recargar | ☐ | ☐ | ☐ | ☐ | ☐ | ☐ |
| Escribir el nombre de una puntuación máxima: aparece un campo arriba (en escritorio ya enfocado; en táctil, al tocarlo se abre el teclado) y el nombre aparece en el diálogo del juego | ☐ | ☐ | ☐ | ☐ | ☐ | ☐ |
| Funciona sin conexión tras la primera visita | ☐ | ☐ | ☐ | ☐ | ☐ | ☐ |
| Aviso de actualización tras desplegar una versión nueva | ☐ | ☐ | ☐ | ☐ | ☐ | ☐ |
| Mando (gamepad): flippers, lanzador y menú. El port SDL2 de Emscripten incluye el driver `SDL_JOYSTICK_EMSCRIPTEN`, que usa la Gamepad API; no se ha probado con un mando real | ☐ | — | — | ☐ | ☐ | ☐ |
| Borrar datos y volver a la pantalla de importación | ☐ | ☐ | ☐ | ☐ | ☐ | ☐ |
| Los acentos del español se ven bien en el juego | ☐ | ☐ | ☐ | ☐ | ☐ | ☐ |

Ya cubierto por tests automáticos sin datos del juego (Vitest y Playwright en Chromium):

- detección de conjuntos, incluidos nombres con mayúsculas mezcladas y carpetas anidadas;
- ZIP;
- persistencia en IDBFS;
- arranque sin banco MIDI;
- multitáctil emulado (Pixel 7);
- comandos del menú;
- pausa en segundo plano;
- modo sin conexión.

## 4. Estética del juego

Hecho: la interfaz web imita el marcador original (marco metálico con bisel, pantallas negras, cifras de matriz de puntos, rótulos rojos, interruptores ON/OFF). Fuentes libres SIL OFL 1.1 alojadas en la propia web y precacheadas (licencias en `licenses/fonts.txt`). Revisado con capturas en Pixel 7 emulado (español e inglés) y escritorio.

| Prueba en dispositivo | P1 | P2 | P3 | P4 | P5 | P6 |
|---|---|---|---|---|---|---|
| Se lee bien al sol y con poco brillo; los ON/OFF y porcentajes se distinguen | ☐ | ☐ | ☐ | ☐ | ☐ | ☐ |
| Las fuentes se ven también sin conexión | ☐ | ☐ | ☐ | ☐ | ☐ | ☐ |

## 5. Antes de publicar

- Abrir una tarea por cada presupuesto o prueba que no pase.
- Para publicar, hay que crear el repositorio en GitHub y activar Pages con origen "GitHub Actions". El merge a `main` lo despliega la CI (`.github/workflows/web.yml`).
- Confirmar que el despliegue no contiene archivos del juego. El job `guard` de la CI lo comprueba.
