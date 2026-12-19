# Estética del juego para la interfaz web — diseño corto

Aprobado por el usuario el 2026-12-19: «C1 con el ON/OFF de la C3» (maquetas en la conversación).

## Intención
Que los menús y controles web parezcan parte del juego: el marcador original (marco gris metálico con bisel, pantallas negras, cifras de matriz de puntos lila, rótulos rojos), sin copiar imágenes, fuentes ni logotipos del juego.

## Decidido
- **Marco y pantallas (C1):** tarjetas = marco gris con bisel; cada bloque (cabecera, cada sección del menú, zonas de la importación) = pantalla negra con bisel hundido.
- **Fuentes libres (SIL OFL 1.1), alojadas en la propia web, solo subconjunto latino:** Doto 900 (cifras, porcentajes, selectores, nombre del récord, puntuaciones), Archivo Black (títulos de sección y botones, rojo y mayúsculas), Lilita One (títulos grandes, lila en cursiva con contorno), Chakra Petch 600 (texto normal). Licencias incluidas en el despliegue.
- **Cifras con puntos apagados** detrás (un «88 %» tenue) en porcentajes.
- **Interruptores ON/OFF (C3):** lectura en matriz de puntos que se enciende en amarillo; el checkbox real sigue ahí (accesible, enfocable).
- **Botones:** gris con bisel; principales rojos; peligrosos rojo oscuro. Tirador del deslizador redondo metálico. Botones táctiles metálicos y lanzador rojo. 🔊 y ☰ en gris con bisel.
- **Mismo estilo** en importación, campo del nombre, avisos y aviso de actualización.
- Los diálogos que dibuja el propio motor (ImGui) no cambian.

## Anti-objetivos
Peor legibilidad o contraste; botones táctiles < 44 px; peticiones a terceros por las fuentes; romper el modo sin conexión (las fuentes se precachean).

## Enfoques
A, B, C y C1–C4 mostrados como maquetas; elegido C1 + ON/OFF de C3.

## Plan
1. Fuentes: dependencias `@fontsource/*` (solo `latin-*.css`), precache de `woff2`, archivo de licencias en `dist`.
2. Estructura: menú con cabecera y secciones como pantallas, interruptor con lectura ON/OFF, `data-ghost` en porcentajes; importación en tres pantallas. Tests unitarios de la estructura nueva (ON/OFF sigue al checkbox, ghost con la misma longitud que el valor localizado).
3. Estilos: reescritura de `styles.css` con la paleta y las piezas anteriores.
4. Verificación: suites completas, capturas reales en móvil y escritorio (con datos del juego, solo locales), checklist.
