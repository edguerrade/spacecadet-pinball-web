# Lista de comprobación de lanzamiento — Space Cadet Pinball Web

Estado: **pendiente de las pruebas con datos del juego y en dispositivos reales.**
Medido el 2026-12-18 sobre la rama `web-port`.

## 1. Presupuestos medidos

| Medida | Presupuesto | Resultado | Estado |
|---|---|---|---|
| `web/dist` en gzip, sin `timidity/` | ≤ 3 MB | 0,95 MB (991 614 bytes). El WASM son 786 815 bytes | ✅ |
| Banco MIDI `timidity/` | no cuenta en el presupuesto: se descarga bajo demanda | 33 MB en disco; solo se descargan los patches que usan las canciones | ℹ️ |
| Carga del motor, Chromium headless con CPU ×4, sin datos | orientativo | 1.ª visita 359 ms; 2.ª visita 147 ms | ✅ orientativo |
| Arranque en segunda visita con datos, en un móvil de gama media | ≤ 3 s | — | ⛔ bloqueado: hacen falta datos y un dispositivo |
| FPS en partida, media de 60 s | ≥ 58 | — | ⛔ bloqueado: hacen falta datos y un dispositivo |
| Regresión de física, escritorio contra web (`TEST_DATA_DIR=… bash tools/physics-regression.sh`) | `MATCH` | — | ⛔ bloqueado: hacen falta datos |

Cómo se midió el tamaño:

```
cd web && npx vite build
cd dist && find . -type f ! -path './timidity/*' -exec sh -c 'gzip -9c "$1" | wc -c' _ {} \; | awk '{s+=$1} END {print s}'
```

## 2. Pruebas manuales

Plataformas: Android Chrome (P1), iPhone Safari en el navegador (P2) y como app instalada (P3), y escritorio con Chrome (P4), Firefox (P5) y Safari (P6).

| Prueba | P1 | P2 | P3 | P4 | P5 | P6 |
|---|---|---|---|---|---|---|
| Importar una carpeta | ☐ | ☐ | ☐ | ☐ | ☐ | ☐ |
| Importar archivos sueltos | ☐ | ☐ | ☐ | ☐ | ☐ | ☐ |
| Importar un ZIP | ☐ | ☐ | ☐ | ☐ | ☐ | ☐ |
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

## 3. Antes de publicar

- Abrir una tarea por cada presupuesto o prueba que no pase.
- Para publicar, hay que crear el repositorio en GitHub y activar Pages con origen "GitHub Actions". El merge a `main` lo despliega la CI (`.github/workflows/web.yml`).
- Confirmar que el despliegue no contiene archivos del juego. El job `guard` de la CI lo comprueba.
