# Hay Equipo Web
Versión web responsive de **Hay Equipo**, diseñada como producto deportivo real
para pádel y tenis. React + TypeScript forman el frontend y Supabase es la
fuente de verdad para autenticación y datos compartidos.

La implementación Flutter existente se conserva bajo `legacy/flutter/` como
referencia y no se utiliza por la web actual.

## Qué incluye

- Registro, inicio de sesión, verificación de correo y recuperación de contraseña con Supabase Auth.
- Perfil deportivo editable, con pádel/tenis, nivel y modalidad.
- Exploración de jugadores y partidos con datos reales de Supabase.
- Creación de partidos, solicitudes de lugar y aprobación del organizador.
- Capacidad de participantes y estados protegidos por funciones/RLS en PostgreSQL.
- Interfaz mobile-first; no usa datos ficticios como fuente de verdad.

Chat, historias, resultados deportivos verificados, Pasaporte Deportivo, PDF y
moderación todavía no están disponibles; no se muestran como funcionalidades
activas en la experiencia principal.

## Estado de publicación

| Parte | Estado |
| --- | --- |
| Esquema Supabase | Aplicadas las migraciones de pádel/tenis, seguridad y solicitudes a partidos. |
| Web | MVP implementado; compilación de producción verificada. |
| Netlify | Sitio configurado en `https://salepartido.netlify.app/`; confirmar el último despliegue tras actualizar `main`. |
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

El proyecto incluye `netlify.toml`: Netlify compila `frontend` y publica
`frontend/dist` al desplegar la rama `main`. Configurá en Netlify las variables
`VITE_SUPABASE_URL` y `VITE_SUPABASE_PUBLISHABLE_KEY` (Project URL y publishable
key de Supabase). No cargues `service_role`, contraseñas ni claves privadas.

En Supabase, configurar Authentication → URL Configuration:

- Site URL: `https://salepartido.netlify.app`.
- Redirect URL adicional para desarrollo: `http://localhost:5173/**`.
- Permitir también `https://salepartido.netlify.app/**` y probar confirmación y recuperación de contraseña.

El repositorio está conectado a GitHub y Netlify. Publicar los cambios locales
en `main` inicia un nuevo despliegue; antes de invitar usuarios, confirmar que
el sitio muestra la nueva aplicación y que las variables de entorno están
cargadas en Netlify.
El plan gratuito de hosting/database puede servir para comenzar, sujeto a sus
límites, pausas y políticas vigentes; revisar consumo antes de abrir el acceso.

## Estructura

```text
frontend/          React, TypeScript y estilos responsive
supabase/          Migraciones PostgreSQL y configuración local
legacy/flutter/    copia de referencia del proyecto original Hay Equipo
```
