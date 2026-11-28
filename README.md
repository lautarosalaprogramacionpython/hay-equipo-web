# Hay Equipo Web
Versión web responsive de **Hay Equipo**, diseñada como producto deportivo real
para pádel y tenis. React + TypeScript forman el frontend y Supabase es la
fuente de verdad para autenticación y datos compartidos.

La implementación Flutter existente se conserva bajo `legacy/flutter/` como
referencia y no se utiliza por la web actual.

## Qué incluye

- Registro, inicio de sesión, verificación de correo y recuperación de contraseña con Supabase Auth.
- Perfil deportivo editable, con pádel/tenis, nivel y modalidad.
- Muro con lectura y creación de publicaciones de texto reales.
- Exploración de jugadores y partidos con datos reales de Supabase.
- Creación de partidos, solicitudes de lugar y aprobación del organizador.
- Capacidad de participantes y estados protegidos por funciones/RLS en PostgreSQL.
- Interfaz mobile-first; no usa datos ficticios como fuente de verdad.

El acceso admite correo/contraseña y ya incluye el botón de Google. Google OAuth
no cobra por inicio de sesión, pero requiere el alta única de un cliente OAuth;
el acceso por teléfono no está habilitado porque el envío de SMS puede generar
cargos.

Chat, historias, resultados deportivos verificados, Pasaporte Deportivo, PDF y
moderación todavía no están disponibles. El Muro permite publicaciones de
texto, pero aún no incluye reacciones, comentarios ni imágenes.

## Estado de publicación

| Parte | Estado |
| --- | --- |
| Esquema Supabase | Aplicadas las migraciones de pádel/tenis, seguridad y solicitudes a partidos. |
| Web | MVP implementado; compilación de producción verificada. |
| GitHub Pages | Publicación automatizada desde `main` en `https://lautarosalaprogramacionpython.github.io/hay-equipo-web/`. |
| Netlify | `https://salepartido.netlify.app/` permanece en línea, pero los nuevos despliegues de producción están pausados por el plan del equipo. |
| Prueba con usuarios | Pendiente validar registro, correo, perfil y coordinación entre dos cuentas reales. |

## Desarrollo local
Requisitos: Node.js 20.19+ o 22.12+.

```powershell
cd frontend
npm install
copy .env.example .env.local
# Configurá VITE_SUPABASE_URL y VITE_SUPABASE_PUBLISHABLE_KEY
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

En Supabase, configurar Authentication → URL Configuration:

- Site URL: `https://lautarosalaprogramacionpython.github.io/hay-equipo-web/`.
- Redirect URL: `https://lautarosalaprogramacionpython.github.io/hay-equipo-web/**`.
- Para desarrollo local, permitir también `http://localhost:5173/**`.
- Probar confirmación y recuperación de contraseña en el dominio publicado.

Para habilitar Google, creá un cliente OAuth de tipo Web en [Google Auth Platform](https://console.cloud.google.com/auth/clients):

- Origen JavaScript autorizado: `https://lautarosalaprogramacionpython.github.io`.
- URI de redirección autorizada: `https://zcpmmsvbrduqkrzcwpjj.supabase.co/auth/v1/callback`.
- En Supabase, Authentication → Sign In / Providers → Google, pegá el Client ID y Client Secret. No los agregues al código, GitHub ni a variables `VITE_*`.
- Si la pantalla de consentimiento queda en modo Testing, agregá allí las cuentas que podrán probarlo.
- La web solo muestra el botón cuando `VITE_GOOGLE_OAUTH_ENABLED=true` está presente durante el build. Dejalo en `false` hasta que Google esté habilitado en Supabase para evitar el error `Unsupported provider`.

El repositorio es público y la clave publishable de Supabase se inyecta en el
workflow de Pages; no agregues `service_role`, contraseñas ni claves privadas.
Antes de invitar usuarios, confirmar que el workflow terminó correctamente,
que Supabase permite las URLs anteriores y probar registro, perfil y partidos
con dos cuentas reales.
El plan gratuito de hosting/database puede servir para comenzar, sujeto a sus
límites, pausas y políticas vigentes; revisar consumo antes de abrir el acceso.

## Estructura

```text
frontend/          React, TypeScript y estilos responsive
supabase/          Migraciones PostgreSQL y configuración local
legacy/flutter/    copia de referencia del proyecto original Hay Equipo
```
