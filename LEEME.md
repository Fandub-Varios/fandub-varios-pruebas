# Fandub Varios — copia independiente revisada

No se ha modificado ni publicado tu repositorio. **Conserva el RAR original**: es respaldo con las plantillas y archivos anteriores. Esta carpeta es exclusivamente la versión revisada destinada a previsualización. No contiene credenciales/PHP, ejecutables, plantillas sin uso o borradores erróneos de Bakuman 2–12.

## Cómo probarla en Windows
1. Extrae el ZIP en una carpeta nueva. No reemplaces todavía tu repositorio original.
2. Haz doble clic sobre `index.html` en la carpeta extraída. No necesitas servidor ni instalar programas.
3. Si prefieres editar, abre la carpeta en VS Code; puedes previsualizar con Live Server, pero es opcional. La misma versión también funciona en GitHub Pages.
4. Revisa antes de publicar. Cuando decidas publicar, copia **el contenido** de esta carpeta a una rama/copia del repositorio GitHub Pages, no el RAR original. No es necesario PHP ni servidor adicional.

## Cómo actualizar proyectos
`data/catalogo.js` es la fuente única de información y funciona también desde archivos locales. Conserva la línea `window.FANDUB_CATALOGO = [` y el cierre `];`, y edita la lista interior como JSON (comillas dobles, sin coma final). No es necesario regenerar por cambios de datos en páginas existentes. Cada proyecto tiene:
- `id` = nombre de carpeta, `title`, `status` (en_emision, finalizados, peliculas, proximamente), `poster`, `genres`, `synopsis`, `credits`;
- `episodes`: lista en orden de publicación. Cada episodio tiene `file`, `title`, `servers` (lista de nombre/URL de reproductor que ya tengas autorizado).
- Marca `estreno: true` o `nuevo: true` en el episodio que deba destacarse; cambia a false al retirar el destacado. Se admite `fecha` YYYY-MM-DD para ordenar publicaciones reales, nunca fechas inventadas. Bakuman 1 es ahora el único destacado porque así se confirmó.
- El panel Más fandubs lista proyectos publicados por orden alfabético (hasta 7). No inventa métricas de popularidad.
- Los proyectos próximos no enlazan a capítulos inexistentes.
- Al agregar un proyecto/capítulo, ejecuta `py herramientas/generar_paginas.py` en esta carpeta para crear las páginas HTML correspondientes (Python 3 estándar). Si retiras un episodio del catálogo, retira también su HTML de la futura publicación; el generador no elimina archivos.
- En los reproductores, cada opción carga únicamente cuando el visitante la selecciona. Se reemplaza el reproductor anterior, no acumula tres vídeos. Las URLs existentes fueron trasladadas sin reproducir/descargar su contenido; confirma tus derechos y disponibilidad de cada servidor. Si no está autorizada alguna, retírala de `servers`.

## Cambios y límites
- Navegación común con cinco redes, portada negra/celeste y artes originales, Quiénes somos, tarjetas responsive, orden A–Z/Z–A en secciones.
- Se preservan únicamente capítulos enlazados y visibles en las sinopsis originales; los borradores quedan en el RAR original. Bakuman 2–12 tenían URLs copiadas de otro proyecto y no se incluyen.
- Los archivos originales de diseño no usados se conservan en el RAR original y no se publican en esta entrega. Revisa las licencias de tus imágenes y demás materiales. No se reproduce ni se verifica contenido audiovisual externo; no se han consultado los servidores.
- La plantilla visual anterior era Colorlib; esta versión usa CSS/HTML/JS propios, conservando paleta y artes del grupo, sin depender de scripts de terceros. Los comentarios externos no se cargan automáticamente.

## Validación de esta entrega
109 páginas HTML, 13 fichas y 88 capítulos/películas/OVA registrados. Todas las rutas locales respondieron HTTP 200; los cuatro ordenamientos y todas las opciones de reproductor se probaron con DOM simulado y sin conexión externa. No se pudo capturar una vista real de navegador en el entorno de trabajo; revisa visualmente la versión móvil y escritorio en tu equipo.

### Carrusel de inicio
Cada proyecto puede incluir `banner` (ruta de la imagen), `bannerOrden`, `bannerTitulo`, `bannerSubtitulo` y opcionalmente `bannerEpisodio` (archivo de película/episodio publicado). Se muestran los banners configurados por orden, independientes de las listas de estrenos y nuevos capítulos. Se restauraron Bakuman y Zutto Mae Kara Suki Deshita con sus imágenes y destinos originales; no se incluyeron proyectos próximos. Las flechas aparecen dentro de una ventana de altura estable.

### Ajustes visuales y orden
- El orden definido es el orden de los proyectos en el catálogo. Las listas también permiten A–Z y Z–A.
- En emisión usa la cantidad de capítulos visibles y el campo `capitulosTotales`, contrastado con las tarjetas originales. El tipo `OVAS` indica que se cuentan las OVAs.
- Los botones de reproductor solo muestran Opción 1, Opción 2, Opción 3; los servidores existentes no cambian.
- Si ya cambiaste algún arte, usa el ZIP de parche en vez del ZIP completo. Contiene solo JS, CSS, catálogo y documentación; no incluye imágenes ni sobrescribe tus artes.
