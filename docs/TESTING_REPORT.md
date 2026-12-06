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
conversaciones. Una prueba válida debe configurar las URL de Auth y usar dos
cuentas de prueba controladas por el propietario del proyecto.

| Flujo | Estado |
| --- | --- |
| Compilación TypeScript y bundle de producción para Pages | Pasó localmente con la misma configuración del workflow |
| Tests de Auth (URL, redirect explícito y limpieza de callback) | Pasó: 8 |
| Bundle: URL de Pages compilada y `localhost:3000` ausente | Pasó |
| Carga de la página pública | Pasó en el deploy de autenticación; siguiente deploy social pendiente |
| Conexión a Supabase | Proyecto `ACTIVE_HEALTHY`; endpoints públicos de Auth y PostgREST respondieron HTTP 200 |
| Tablas sociales y medios | RLS habilitado; bucket privado, imágenes limitadas a 8 MB y JPG/PNG/WebP |
| Acceso anónimo a tablas sociales | Las lecturas no devolvieron datos y la escritura de equipos fue rechazada con HTTP 401 |
| Acceso a conversaciones | Función de membresía en esquema privado; privilegios públicos/anon revisados |
| Registro con contraseñas distintas | Probado en Pages: muestra “Las contraseñas no coinciden”; no envía solicitud a Auth ni crea una cuenta |
| Confirmación de correo en GitHub Pages | Pendiente de configuración Supabase y cuenta de prueba |
| Recuperación y actualización de contraseña | Pendiente de cuenta de prueba |
| Edición de perfil | Pendiente de cuenta de prueba |
| Búsqueda de jugadores | Pendiente de dos perfiles reales |
| Crear partido, solicitar y aprobar entre dos cuentas | Pendiente |
| Seguridad RLS ante usuario no organizador | Pendiente de prueba de integración |
| Muro con fotos, reacciones y comentarios | Implementado; requiere prueba de flujo entre cuentas |
| Historias de 24 horas y almacenamiento | Implementado; requiere prueba de carga/visualización entre cuentas |
| Equipos e ingreso/aprobación | Implementado; requiere prueba de aceptación entre cuentas |
| Torneos y límite transaccional | Implementado; requiere prueba de cupo concurrente y organizador |
| Mensajes privados y notificaciones | Implementado; requiere prueba de aislamiento/entrega entre cuentas |
