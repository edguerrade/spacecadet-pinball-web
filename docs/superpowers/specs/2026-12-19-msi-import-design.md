# Importar el instalador `.msi` — diseño corto

Aprobado por el usuario el 2026-12-19.

## Intención

Quien solo tiene el instalador original (`.msi`) de 3D Pinball puede subirlo tal cual en la pantalla de importación y la web extrae los archivos del juego sin pasos manuales.

## Objetivos

- El selector de archivos y el arrastrar y soltar aceptan `.msi` junto a lo que ya aceptan (`.dat`, `.wav`, `.mid`, `.mds`, `.zip`, carpetas).
- El `.msi` se convierte en una lista de archivos (`ImportedFile[]`) con sus nombres reales y entra en la detección existente (`detectDataSet`), que ya ignora mayúsculas y descarta lo que no necesita (por ejemplo `PINBALL.EXE`).
- Un estado «Extrayendo…» mientras se procesa.
- Error claro y traducido (es/en) si el `.msi` no se puede leer o usa una compresión no soportada (LZX, Quantum); el mensaje sugiere subir los archivos sueltos.

## No objetivos

- Instaladores `.exe` (p. ej. Full Tilt!) y compresión LZX.
- Ejecutar nada del instalador.

## Anti-objetivos

- Que el `.msi` o su contenido salga del navegador o entre en el repositorio, la CI o el despliegue.
- Aumentar el peso de la carga inicial: el lector se carga bajo demanda (`import()` dinámico).

## Enfoques

1. **Lector propio** (elegido): contenedor CFB + tablas del MSI (`_StringPool`, `_StringData`, `File`) + CAB con MSZIP descomprimido con `fflate` (ya es dependencia; `inflateSync` con `dictionary` para el diccionario que arrastran los bloques). Sin dependencias nuevas, poco código, bajo demanda.
2. Librerías de npm para CFB y CAB: más peso y calidad dudosa en las de CAB.
3. msitools/gcab compilados a WebAssembly: desproporcionado.

## Detalles

- Nombres: la tabla `File` da `FileName` como `CORTO|Largo`; se usa la parte larga. Las entradas del CAB se llaman por la clave de `File`. Si la tabla no se puede leer, se usan los nombres del CAB como respaldo.
- Solo se extraen los cabinets incrustados (streams cuyo nombre empieza por `#` en la tabla `Media`, o en su defecto cualquier stream con firma `MSCF`).
- Pruebas: unitarias con un `.msi` sintético generado en el propio test (sin contenido de Microsoft), cubriendo CFB, string pool, tabla `File`, CAB MSZIP con varios bloques, y error en LZX. E2E local con el `.msi` real (`TEST_MSI`), que importa y llega a jugar; se omite si no está.

## A criterio del implementador

Estructura interna de módulos, textos exactos de i18n, límites de tamaño razonables.
