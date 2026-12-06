# Informe de pruebas — Hay Equipo

## Automatizadas disponibles

`npm test` usa el runner nativo de Node y cubre la URL para Pages/desarrollo,
la validación de host/base, limpieza de callback y los parámetros `redirect_to`
que el cliente Supabase envía para registro, recuperación y Google OAuth.
`npm run build` ejecuta TypeScript (`tsc -b`) y Vite.
No hay un script de lint configurado.

La auditoría de dependencias de npm terminó con 0 vulnerabilidades.

## Pruebas que requieren acceso real

No se han ejecutado pruebas end-to-end con credenciales de dos usuarios de
prueba. No se deben usar las credenciales ni los enlaces de sesión pegados en
conversaciones. Una prueba válida debe generar enlaces nuevos después de
corregir las URL de Supabase y comprobarlos en el dominio publicado.

| Flujo | Estado |
| --- | --- |
| Compilación TypeScript y bundle de producción para Pages | Pasó localmente con la misma configuración del workflow |
| Tests de Auth (URL, redirect explícito y limpieza de callback) | Pasó: 8 |
| Bundle: URL de Pages compilada y `localhost:3000` ausente | Pasó |
| Carga de la página pública | Pasó después del deploy `b177937`; sin errores de consola |
| Conexión a Supabase | Proyecto `ACTIVE_HEALTHY`; endpoints públicos de Auth y PostgREST respondieron HTTP 200 |
| Registro con contraseñas distintas | Probado en Pages: muestra “Las contraseñas no coinciden”; no envía solicitud a Auth ni crea una cuenta |
| Confirmación de correo en GitHub Pages | Pendiente de configuración Supabase y cuenta de prueba |
| Recuperación y actualización de contraseña | Pendiente de cuenta de prueba |
| Edición de perfil | Pendiente de cuenta de prueba |
| Búsqueda de jugadores | Pendiente de dos perfiles reales |
| Crear partido, solicitar y aprobar entre dos cuentas | Pendiente |
| Seguridad RLS ante usuario no organizador | Pendiente de prueba de integración |
| Funciones sociales no implementadas | No aplicable; ver matriz de paridad |
