# Auditoría inicial de Hay Equipo

## Arquitectura elegida

La web React/TypeScript será la implementación principal. Supabase será la
plataforma de autenticación y PostgreSQL para datos compartidos.

`legacy/flutter/` se conserva como referencia visual y funcional; no debe
usarse como fuente de verdad ni desplegarse como producto simultáneo.

## Estado inicial

- La UI web estaba orientada a fútbol 5/7.
- Había datos ficticios y persistencia local en el navegador.
- FastAPI/SQLite era una API separada sin autenticación.
- Flutter tenía Firebase y SharedPreferences, pero no estaba conectado a la web.
- Una migración Supabase heredada contenía tablas de fútbol y RLS parcial.

## Base implementada

- Cliente Supabase en el frontend.
- Acceso con correo y contraseña.
- Registro con verificación de correo compatible con Supabase Auth.
- Perfil por usuario.
- Migración inicial para pádel, tenis, perfiles, publicaciones y partidos.
- RLS para registros personales y publicaciones.

## Pendiente inmediato

- Crear el proyecto Supabase y aplicar la migración.
- Confirmar URL de sitio y redirects.
- Completar tipos deportivos y modalidades en toda la interfaz.
- Implementar datos reales de partidos y participantes.
- Reemplazar las vistas aún basadas en estructuras heredadas de fútbol.
- Incorporar chat, historias, PDF, estadísticas y administración por fases.
