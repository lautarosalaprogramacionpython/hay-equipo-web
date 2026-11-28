# Auditoría inicial de Hay Equipo

## Arquitectura elegida

La web React/TypeScript es la implementación principal. Supabase provee
autenticación y PostgreSQL para datos compartidos.

`legacy/flutter/` se conserva como referencia visual y funcional; no debe
usarse como fuente de verdad ni desplegarse como producto simultáneo.

## Estado inicial

- La UI web estaba orientada a fútbol 5/7.
- Había datos ficticios y persistencia local en el navegador.
- FastAPI/SQLite era una API separada sin autenticación.
- Flutter tenía Firebase y SharedPreferences, pero no estaba conectado a la web.
- Una migración Supabase heredada contenía tablas de fútbol y RLS parcial.

## Estado actual

- **Base de datos — lista:** tres migraciones aplicadas en Supabase: esquema, seguridad de funciones y coordinación de partidos.
- **Web — implementada:** autenticación, perfiles, búsqueda de jugadores y partidos de pádel/tenis con solicitudes y aprobación.
- **Compilación — verificada:** `npm run build` termina correctamente.
- **Despliegue — pendiente de actualización:** publicar los cambios locales en `main` y confirmar el nuevo build de Netlify en `https://salepartido.netlify.app/`.
- **Prueba real — pendiente:** validar registro/correo y el flujo de partido con dos cuentas.

## Fuera del MVP actual

No están implementados chat, historias, resultados confirmados, Pasaporte
Deportivo, exportación PDF ni moderación. Incorporarlos por fases, sin anunciarlos
como funciones disponibles antes de terminarlos.
