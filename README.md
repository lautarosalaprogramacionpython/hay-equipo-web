# Hay Equipo Web
Versión web responsive de **Hay Equipo**, diseñada como producto deportivo real
para pádel y tenis. React + TypeScript forman el frontend y Supabase será la
fuente de verdad para autenticación, PostgreSQL, almacenamiento y Realtime.

La implementación Flutter existente se conserva bajo `legacy/flutter/` como
referencia y no se utiliza por la web actual.

## Qué incluye

- Registro e inicio de sesión con Supabase Auth.
- Perfil asociado al usuario autenticado.
- Base PostgreSQL preparada para pádel y tenis.
- Publicaciones persistidas en Supabase.
- Partidos deportivos con fecha, zona y modalidad.
- RLS preparada para datos personales y deportivos.
- Interfaz mobile-first sin datos ficticios como fuente de verdad.

Los chats, historias, PDF, estadísticas y módulos sociales avanzados se
implementarán por fases después de estabilizar autenticación y datos principales.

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
Aplicar las migraciones de `supabase/migrations` con Supabase CLI o desde el SQL
Editor del proyecto. Configurar confirmación de correo y URLs permitidas antes
de habilitar usuarios reales.

El proyecto incluye `netlify.toml`: al conectar el repositorio a Netlify, compila
`frontend` y publica `frontend/dist`. Configurá en Netlify las variables
`VITE_SUPABASE_URL` y `VITE_SUPABASE_PUBLISHABLE_KEY` (Project URL y publishable
key de Supabase). No cargues `service_role`, contraseñas ni claves privadas.

En Supabase, configurar Authentication → URL Configuration:

- Site URL: URL `*.netlify.app` asignada al sitio.
- Redirect URL adicional para desarrollo: `http://localhost:5173/**`.
- Activar confirmación de correo y comprobar los enlaces de verificación.

Para publicar, el código debe estar en GitHub. Este directorio aún no tiene un
repositorio Git inicializado; creá un repositorio nuevo y conectalo en Netlify.
El plan gratuito de hosting/database puede servir para comenzar, sujeto a sus
límites, pausas y políticas vigentes; revisar consumo antes de abrir el acceso.

## Estructura

```text
frontend/          React, TypeScript y estilos responsive
supabase/          Migraciones PostgreSQL y configuración local
legacy/flutter/    copia de referencia del proyecto original Hay Equipo
```
