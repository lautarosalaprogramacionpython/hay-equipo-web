# Readiness de producción — Hay Equipo

**Estado: LISTA PARA DEMO; no declarada lista para producción abierta.** La web
pública carga, está conectada al proyecto Supabase activo y permite probar el
producto con cuentas existentes o de prueba. Aún no se completó una prueba
extremo a extremo entre dos cuentas.

## Hechos comprobados

- Producción: `https://lautarosalaprogramacionpython.github.io/hay-equipo-web/`.
- Supabase activo y verificado: proyecto `zcpmmsvbrduqkrzcwpjj` en estado
  `ACTIVE_HEALTHY`; los endpoints públicos de Auth y PostgREST responden. El
  frontend usa únicamente la publishable key. No hay `service_role` en el
  bundle.
- Authentication está configurado para la web publicada: Site URL en el
  dominio de GitHub Pages, redirects de registro, recuperación y OAuth
  permitidos, registro por correo habilitado y confirmación de correo activa.
- La protección de contraseñas filtradas no está habilitada: Supabase la
  reserva para planes Pro y superiores. Es una limitación conocida del plan
  Free, no un requisito para abrir la demo con cuentas de prueba.
- La web usa el mismo proyecto Supabase. También está aplicada y verificada la
  migración multimedia/pasaporte: publicaciones e historias admiten foto/video,
  mensajes admiten archivos y resultados verificados alimentan una vista de
  estadísticas. El bucket es privado; las imágenes se limitan a 8 MB, los
  videos a 25 MB/60 s y el audio a 10 MB. Los adjuntos de chat requieren
  membresía de la conversación.
- Se añadió flujo PKCE y el build de Pages ahora requiere y valida la URL
  pública `https://lautarosalaprogramacionpython.github.io/hay-equipo-web/`.
- El cliente de Supabase recibe redirects explícitos y diferenciados para
  registro, recuperación y OAuth; las pruebas verifican la URL enviada en las
  solicitudes de registro y recuperación.
- El formulario de registro valida que las contraseñas coincidan; el control
  existente permite mostrarlas u ocultarlas localmente.
- RLS limita la escritura de perfiles/publicaciones al usuario y el flujo de
  partidos usa funciones que comprueban organizador y capacidad.
- Se conectaron equipos, solicitudes a equipos, torneos gratuitos con cupos
  transaccionales, conversaciones privadas, historias de 24 horas, reacciones,
  comentarios y notificaciones. Se agregaron chat multimedia, búsqueda tipo
  descubrimiento y rankings por deporte basados solo en resultados confirmados
  por todos los participantes. Moderación y notificaciones push cuando la
  página está cerrada siguen fuera del alcance.
- El acceso anónimo a tablas sociales está bloqueado por RLS; la función de
  membresía de conversación está en un esquema privado, fuera de la API REST.
- Flutter y web usan proveedores/backend distintos (Firebase y Supabase).

## Alcance y límites de la demo

La demo sirve para explorar jugadores y partidos de pádel/tenis, editar el
perfil deportivo, publicar fotos/videos, crear equipos y torneos, compartir
historias, conversar con texto/medios/notas de voz y consultar estadísticas.
Iniciar
sesión con correo y contraseña; usar cuentas de prueba y no compartir
contraseñas. Para validar interacciones entre personas, abrir cada cuenta en un
perfil de navegador separado.

Pendientes antes de presentar la web como producción abierta:

1. Completar en el sitio publicado los flujos reales de confirmación de correo,
   recuperación de contraseña y uso con dos cuentas. No se deben afirmar como
   verificados hasta hacer esas pruebas.
2. Probar entre cuentas partidos y cupos, equipos, torneos, publicaciones,
   historias, todos los tipos de adjuntos, resultados y rankings; incluir
   permisos y accesos no autorizados.
3. Revisar privacidad, exportación/borrado de datos y políticas legales. La
   web todavía no ofrece eliminación de cuenta.
4. La protección contra contraseñas filtradas requiere plan Pro o superior; no
   está disponible en el plan Free. Google permanece deshabilitado y SMS no se
   habilita por defecto. Para habilitar Google faltan el Google Cloud OAuth
   Web Client, Client ID/Secret cargados en Supabase, el provider habilitado y
   `VITE_GOOGLE_OAUTH_ENABLED=true` en el build. El secreto debe quedar fuera
   del frontend.
5. No anunciar como disponibles las funciones que siguen pendientes según
   [la matriz de paridad](WEB_MOBILE_PARITY.md).
