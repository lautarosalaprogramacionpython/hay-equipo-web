# Readiness de producción — Hay Equipo

**Estado: NOT READY FOR PRODUCTION.** La web tiene funciones reales de
autenticación, perfil, búsqueda, partidos y publicaciones de texto, pero no
alcanza la paridad solicitada ni se verificó con dos cuentas reales.

## Hechos comprobados

- Producción: `https://lautarosalaprogramacionpython.github.io/hay-equipo-web/`.
- Supabase activo y verificado: proyecto `zcpmmsvbrduqkrzcwpjj` en estado
  `ACTIVE_HEALTHY`; los endpoints públicos de Auth y PostgREST responden. El
  frontend usa únicamente la publishable key. No hay `service_role` en el
  bundle.
- La web publicada usa el mismo proyecto Supabase. Las migraciones base,
  seguridad y solicitudes a partidos están aplicadas; las cinco tablas del MVP
  tienen RLS habilitado. No se crearon cuentas ni datos de prueba durante la
  verificación.
- Se añadió flujo PKCE y el build de Pages ahora requiere y valida la URL
  pública `https://lautarosalaprogramacionpython.github.io/hay-equipo-web/`.
- El cliente de Supabase recibe redirects explícitos y diferenciados para
  registro, recuperación y OAuth; las pruebas verifican la URL enviada en las
  solicitudes de registro y recuperación.
- El formulario de registro valida que las contraseñas coincidan; el control
  existente permite mostrarlas u ocultarlas localmente.
- RLS limita la escritura de perfiles/publicaciones al usuario y el flujo de
  partidos usa funciones que comprueban organizador y capacidad.
- No existen buckets de Storage ni funciones Edge. El esquema no incluye
  equipos, torneos, chat, historias, reacciones, comentarios ni moderación.
- Flutter y web usan proveedores/backend distintos (Firebase y Supabase).

## Bloqueos antes de invitar usuarios

1. En Supabase → Authentication → URL Configuration, fijar Site URL a
   `https://lautarosalaprogramacionpython.github.io/hay-equipo-web/` y permitir
   `https://lautarosalaprogramacionpython.github.io/hay-equipo-web/**`.
   Para desarrollo, permitir `http://localhost:5173/**`. El correo compartido
   anteriormente tenía `redirect_to=http://localhost:3000`; ese enlace viejo
   no se actualiza. El código publicado envía un redirect explícito, pero el
   dashboard y las plantillas no se pudieron inspeccionar ni modificar con las
   herramientas disponibles. Revisar las plantillas de confirmación y
   recuperación para que sus enlaces usen `{{ .ConfirmationURL }}` y pedir un
   enlace nuevo después de publicar.
   La protección de contraseñas filtradas también está deshabilitada en Auth;
   habilitarla en la configuración del proyecto antes de invitar usuarios.
2. Ejecutar el flujo real de registro, confirmación, recuperación, cambio de
   contraseña y cierre de sesión en el dominio publicado.
3. Probar búsqueda, solicitud y aprobación de partido con dos cuentas distintas,
   incluyendo intentos no autorizados y partido lleno.
4. Completar y verificar privacidad, exportación/borrado de datos y políticas
   legales. La web todavía no ofrece eliminación de cuenta.
5. No anunciar como disponibles las funciones sin backend/UI indicadas en
   [la matriz de paridad](WEB_MOBILE_PARITY.md).
6. Google permanece deshabilitado. No se debe mostrar el botón hasta configurar
   el proveedor en Supabase y activar el flag del build. SMS puede tener costo;
   no se habilita por defecto.

No se deben considerar satisfechos estos bloqueos solo porque el build pase o
la página cargue. La aceptación requiere pruebas contra el proyecto real y la
configuración de autenticación del dashboard.
