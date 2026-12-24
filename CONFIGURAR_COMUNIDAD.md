# Comentarios y audiciones — preparación de Supabase

La web sigue siendo estática, funciona por doble clic para navegar y **no incluye servicios ni credenciales configuradas**. No publica comentarios de ejemplo ni audiciones ficticias. Para recibir datos reales, necesitarás configurar un proyecto Supabase propio. No se ha creado ni publicado nada.

## 1. Configurar tu proyecto
1. Crea (o elige) un proyecto Supabase desde su panel oficial. Elige región, contraseña de la base de datos y guarda esa contraseña en un lugar privado. No hace falta introducirla en esta página. Revisa los límites y condiciones de tu plan.
2. En **SQL Editor**, abre una consulta nueva, pega el contenido de `supabase/instalacion.sql` y ejecútalo una sola vez. Esto crea únicamente las tablas, permisos, funciones y lista inicial de rutas de Fandub Varios. Si aparece error, no repitas sin revisar: el script utiliza una transacción.
3. En **Authentication / Providers**, habilita el proveedor Email para el administrador y **Anonymous Sign-ins** para visitantes. El visitante no necesita aportar correo ni contraseña para comentar o postularse.
4. En **Authentication / Users**, crea tu propia cuenta de administración (correo + contraseña). Copia su UUID real (ID de usuario, no el correo). En SQL Editor, ejecuta:
```sql
insert into fv_private.admins(user_id)
values ('UUID-REAL-DE-TU-USUARIO'::uuid)
on conflict do nothing;
```
   No compartas ni pongas el UUID/contraseña en el navegador. La autorización de moderación/gestión está en esa tabla privada, no en una configuración del navegador.
5. Copia la URL HTTPS del proyecto y la **clave publicable** (`sb_publishable_...`) o la antigua clave **anon** JWT. Edita `js/supabase-config.js`:
```js
window.FV_SUPABASE = {
  url: 'https://TU-PROYECTO.supabase.co',
  key: 'TU-CLAVE-PUBLICABLE'
};
```
   **Nunca** uses `service_role`, una clave secreta `sb_secret_`, contraseña de base de datos ni credenciales personales en los archivos de la web.
6. Prueba primero en una copia local sin datos reales. Para comentarios/casting con Supabase conectado usa una previsualización HTTP local o GitHub Pages HTTPS. Abrir por doble clic sigue permitido, pero los permisos de origen, almacenamiento de sesión y políticas del navegador pueden limitar las solicitudes autenticadas de `file://`.

## 2. Comentarios
En cada página de capítulo/película/OVA aparece Comentarios, con alias obligatorio y texto máximo de 1200 caracteres. Solo carga comentarios de esa ruta. Las respuestas se agrupan bajo el comentario inicial; se admiten un nivel de respuestas para mantener legible el hilo.
Sin configuración aparece un aviso honesto, no datos inventados. El servicio limita a 3 comentarios/minuto y 30/día por identidad anónima autenticada. La interfaz muestra texto, no HTML ejecutable. No se deben publicar datos personales ni contacto; la validación detecta algunos patrones, pero no sustituye la moderación humana.
Los nuevos capítulos se agregan al catálogo y también hay que autorizar su ruta real en el SQL Editor, por ejemplo:
```sql
insert into fv_private.episodes(episode_key)
values ('ID_PROYECTO/CAPITULO_REAL.html') on conflict do nothing;
```

## 3. Audiciones
Nuevo menú **Audiciones**: muestra audiciones abiertas o cerradas publicadas, personajes, requisitos y formulario privado para candidaturas. No se muestra información del solicitante al público. Las muestras son enlaces HTTPS introducidos por el candidato, no archivos subidos a la web. El usuario debe compartir el enlace solo con permisos válidos para el equipo y consentir el contacto. No solicitamos documentos ni direcciones.
En `administracion.html` tras autenticarte podrás:
- moderar comentarios: ocultar, restaurar o eliminar de forma definitiva (la eliminación del comentario inicial elimina sus respuestas); 
- crear borradores, publicar/abrir o cerrar convocatorias;
- ver, exportar CSV o eliminar candidaturas privadas, hasta 1000 por convocatoria en una consulta.
La descarga contiene datos personales, consérvala en un lugar privado. No publiques ni reenvíes esas candidaturas. Revisa periódicamente los datos y elimina los que ya no necesitas.

## 4. Seguridad y validación antes de publicar
- Las reglas RLS de Supabase separan lectura pública de comentarios visibles y casting, la publicación mediante funciones RPC, y acciones de administrador. No hay edición/insert directo para visitantes. UUID de autores/solicitantes no se entrega al público. La base comprueba capítulo autorizado, respuesta en el mismo capítulo, longitud, límites y que la convocatoria esté abierta y el personaje sea válido.
- Cualquier persona puede crear identidad anónima si el proveedor lo permite. Los límites por identidad reducen abuso, pero no impiden que alguien cree nuevas sesiones; antes de exposición pública revisa límites de Auth, configura protección anti-bots compatible (CAPTCHA requiere adaptar UI si se activa) y modera regularmente.
- No hay backend operativo todavía. La configuración SQL y las llamadas se han revisado mediante pruebas estáticas/simuladas; **no se han probado contra un proyecto Supabase real**. En una copia de pruebas verifica con dos sesiones distintas: enviar/responder, que un visitante no ve datos privados ni puede moderar, administrador autorizado puede ocultar/restaurar, nueva sesión pública no ve ocultos, convocatorias borrador no aparecen y cerradas no admiten formularios ni solicitudes directas. Si falla alguna comprobación, no publiques.
- No se tocaron artes, archivos de vídeo, servidores ni catálogo. No se añadió contador de vistas.
