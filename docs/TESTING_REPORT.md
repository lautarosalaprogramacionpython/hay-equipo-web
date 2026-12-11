# Informe de pruebas — Hay Equipo

## Automatizadas disponibles

`npm test` usa el runner nativo de Node y cubre la URL para Pages/desarrollo,
la validación de host/base, limpieza de callback y los parámetros `redirect_to`
que el cliente Supabase envía para registro, recuperación y Google OAuth.
También valida límites de medios, normalización de resultados y mensajes de
límite temporal de Auth. También cubre filtros reales de descubrimiento.
La ejecución actual pasó 18 pruebas.
`npm run build` ejecuta TypeScript (`tsc -b`) y Vite.
No hay un script de lint configurado.

La auditoría de dependencias de npm terminó con 0 vulnerabilidades.

## Pruebas que requieren acceso real

No se han ejecutado pruebas end-to-end con dos sesiones autenticadas. La
configuración de Auth del proyecto ya permite los redirects del sitio publicado
y exige confirmar el correo. Para probar interacciones, usar cuentas controladas
por el propietario en perfiles de navegador separados; nunca compartir
contraseñas ni enlaces de sesión.

| Flujo | Estado |
| --- | --- |
| Compilación TypeScript y bundle de producción para Pages | Pasó localmente con la misma configuración del workflow |
| Tests de Auth (URL, redirect explícito y limpieza de callback) | Pasó: 8 |
| Bundle: URL de Pages compilada y `localhost:3000` ausente | Pasó |
| Carga de la página pública | Pasó: GitHub Pages sirve la versión social y el inicio de sesión |
| Conexión a Supabase | Proyecto `ACTIVE_HEALTHY`; endpoints públicos de Auth y PostgREST respondieron HTTP 200 |
| Orientación del producto | Pasó: la portada presenta la comunidad de pádel y tenis |
| Configuración de Auth para Pages | Pasó: Site URL y redirects de registro, recuperación y OAuth permitidos; confirmación por correo activa |
| Protección de contraseñas filtradas | No disponible en plan Free; Supabase requiere Pro o superior |
| Esquema multimedia y pasaporte | Migración aplicada; columnas, RPCs y vista de estadísticas verificadas en Supabase |
| Políticas y medios | Bucket privado, RLS de lectura, chat restringido a miembros; imagen 8 MB, video 25 MB/60 s, audio 10 MB |
| Acceso anónimo a tablas sociales | Las lecturas no devolvieron datos y la escritura de equipos fue rechazada con HTTP 401 |
| Acceso a conversaciones | Función de membresía en esquema privado; privilegios públicos/anon revisados |
| Registro con contraseñas distintas | Probado en Pages: muestra “Las contraseñas no coinciden”; no envía solicitud a Auth ni crea una cuenta |
| Confirmación de correo en GitHub Pages | Configuración preparada; falta validar el correo real con una cuenta de prueba |
| Recuperación y actualización de contraseña | Pendiente de prueba real con cuenta de prueba |
| Edición de perfil | Pendiente de cuenta de prueba |
| Búsqueda de jugadores | Pendiente de dos perfiles reales |
| Crear partido, solicitar y aprobar entre dos cuentas | Pendiente |
| Seguridad RLS ante usuario no organizador | Pendiente de prueba de integración |
| Muro con fotos, reacciones y comentarios | Implementado; requiere prueba de flujo entre cuentas |
| Historias de 24 horas y almacenamiento | Implementado; requiere prueba de carga/visualización entre cuentas |
| Equipos e ingreso/aprobación | Implementado; requiere prueba de aceptación entre cuentas |
| Torneos y límite transaccional | Implementado; requiere prueba de cupo concurrente y organizador |
| Mensajes privados y notificaciones | Implementado; requiere prueba de aislamiento/entrega entre cuentas |
| Adjuntos en chat, notas de voz, videos en muro e historias | Implementados; falta probar cargas/reproducción reales con cuentas de prueba |
| Resultados deportivos, confirmación y rankings | Implementados; falta probar confirmación entre todos los participantes |
| Descubrimiento por jugador/deporte/publicaciones | Implementado; falta prueba visual en móvil y con contenido real |
