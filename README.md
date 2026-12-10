# Hay Equipo Web
Versión web responsive de **Hay Equipo**, diseñada como producto deportivo real
para pádel y tenis. React + TypeScript forman el frontend y Supabase es la
fuente de verdad para autenticación y datos compartidos.

La implementación Flutter existente se conserva bajo `legacy/flutter/` como
referencia y no se utiliza por la web actual.

## Qué incluye

- Registro, inicio de sesión, verificación de correo y recuperación de contraseña con Supabase Auth.
- Perfil deportivo editable, con pádel/tenis, nivel y modalidad.
- Menú de cuenta con modo oscuro, edición de nombre/descripción y actualización de correo o contraseña.
- Muro con publicaciones reales de texto/foto/video, edición y eliminación propias, reacciones y comentarios.
- Historias privadas de foto/video que vencen a las 24 horas.
- Reacciones, comentarios, equipos con solicitudes de ingreso y torneos gratuitos con cupos protegidos.
- Chat privado de texto, imagen, video, audio subido y notas de voz grabadas desde el navegador.
- Exploración de jugadores y partidos con filtros combinables por pádel/tenis, modalidad, nivel y, para partidos, zona y fecha; la búsqueda de jugadores también encuentra nombres y descripciones sin distinguir acentos.
- Pasaporte deportivo y rankings simples por victorias; solo cuentan resultados confirmados por todos los participantes.
- Creación de partidos, solicitudes de lugar, aprobación del organizador y búsqueda por zona o próximos 7 días.
- Capacidad de participantes y estados protegidos por funciones/RLS en PostgreSQL.
- Interfaz mobile-first; no usa datos ficticios como fuente de verdad.

El registro y la recuperación usan Supabase Auth con flujo PKCE y redirección
al dominio publicado; el formulario de registro valida la repetición de la
contraseña. La URL pública se comprueba durante el build de GitHub Pages para
evitar volver a enviar enlaces a `localhost`. Google OAuth se muestra solo si
`VITE_GOOGLE_OAUTH_ENABLED=true` y el proveedor está habilitado en Supabase.
El acceso por teléfono no está habilitado porque el envío de SMS puede generar
cargos.

Los límites multimedia de la demo son 8 MB para imágenes, 25 MB y hasta 60
segundos para videos, y 10 MB para audio. Chat, historias, equipos, torneos,
reacciones, comentarios y resultados usan Supabase; los medios se guardan en
un bucket privado y los adjuntos del chat solo son visibles para sus
participantes. Los avisos del navegador requieren permiso del usuario.
Las notificaciones en segundo plano no se garantizan si la página está cerrada.
La aplicación Flutter de referencia usa Firebase para su perfil de
producción y `SharedPreferences`/datos semilla para las pantallas de
demostración; no comparte identidad ni backend con esta web Supabase.

La brecha completa entre ambas aplicaciones y los pendientes para abrir el
producto a usuarios se detallan en [paridad móvil/web](docs/WEB_MOBILE_PARITY.md),
[readiness](docs/PRODUCTION_READINESS.md) y [pruebas](docs/TESTING_REPORT.md).
La versión publicada está disponible para pruebas demo con cuentas propias o
de prueba; los límites pendientes están separados del estado de demo en esos
documentos.

## Estado de publicación

| Parte | Estado |
| --- | --- |
| Esquema Supabase | Migración multimedia y pasaporte aplicada; políticas RLS, RPCs y vista de estadísticas verificadas. |
| Web | Demo MVP con multimedia, búsqueda, confirmación de resultados y rankings; build de producción verificado. |
| GitHub Pages | Publicación automatizada desde `main` en `https://lautarosalaprogramacionpython.github.io/hay-equipo-web/`. |
| Netlify | `https://salepartido.netlify.app/` permanece en línea, pero los nuevos despliegues de producción están pausados por el plan del equipo. |
| Prueba con usuarios | Lista para demo; falta cerrar validación de correo real y flujos entre dos cuentas. |

## Desarrollo local
Requisitos: Node.js 20.19+ o 22.12+.

```powershell
cd frontend
npm install
copy .env.example .env.local
# Configurá VITE_SUPABASE_URL y VITE_SUPABASE_PUBLISHABLE_KEY
npm test
npm run dev
```

Abrí `http://localhost:5173`. Sin credenciales de Supabase, la interfaz mostrará
una pantalla de configuración y no iniciará una sesión ficticia.

## Datos y despliegue

GitHub Actions compila `frontend` y publica `frontend/dist` en GitHub Pages al
actualizar la rama `main`. El build usa `GITHUB_PAGES=true` para resolver
correctamente los recursos bajo `/hay-equipo-web/`. Netlify sigue configurado
por `netlify.toml`, pero no se usa como destino de producción mientras los
despliegues del equipo sigan pausados.

En Supabase, Authentication → URL Configuration ya está configurado para la
demo publicada:

- Site URL: `https://lautarosalaprogramacionpython.github.io/hay-equipo-web/`.
- Redirects permitidos para la web: registro, recuperación y OAuth.
- Para desarrollo local, permitir también `http://localhost:5173/**`.
- Confirmación por correo está activa. Los enlaces antiguos que apuntan a
  `localhost:3000` no se corrigen retroactivamente; pedir uno nuevo desde la
  web publicada.

Para habilitar Google, creá un cliente OAuth de tipo Web en [Google Auth Platform](https://console.cloud.google.com/auth/clients):

- Origen JavaScript autorizado: `https://lautarosalaprogramacionpython.github.io`.
- URI de redirección autorizada: `https://zcpmmsvbrduqkrzcwpjj.supabase.co/auth/v1/callback`.
- En Supabase, Authentication → Sign In / Providers → Google, pegá el Client ID y Client Secret. No los agregues al código, GitHub ni a variables `VITE_*`.
- Si la pantalla de consentimiento queda en modo Testing, agregá allí las cuentas que podrán probarlo.
- La web solo muestra el botón cuando `VITE_GOOGLE_OAUTH_ENABLED=true` está presente durante el build. Dejalo en `false` hasta que Google esté habilitado en Supabase para evitar el error `Unsupported provider`.

El repositorio es público y la clave publishable de Supabase se inyecta en el
workflow de Pages; no agregues `service_role`, contraseñas ni claves privadas.
La protección contra contraseñas filtradas requiere el plan Pro de Supabase y
se deja desactivada durante la demo en plan Free. Usá cuentas de prueba y
revisá las limitaciones en el informe de readiness antes de abrir el producto
al público.
El plan gratuito de hosting/database puede servir para comenzar, sujeto a sus
límites, pausas y políticas vigentes; revisar consumo antes de abrir el acceso.

## Estructura

```text
frontend/          React, TypeScript y estilos responsive
supabase/          Migraciones PostgreSQL y configuración local
legacy/flutter/    copia de referencia del proyecto original Hay Equipo
```
