# Informe de pruebas — Hay Equipo

## Automatizadas disponibles

El frontend no define actualmente scripts de test unitario ni de integración.
El comando de build (`npm run build`) ejecuta TypeScript (`tsc -b`) y Vite.
Se ejecutó para el destino de GitHub Pages con `GITHUB_PAGES=true` y la URL
pública configurada; TypeScript y Vite terminaron correctamente.

## Pruebas que requieren acceso real

No se han ejecutado pruebas end-to-end con credenciales de dos usuarios de
prueba. No se deben usar las credenciales ni los enlaces de sesión pegados en
conversaciones. Una prueba válida debe generar enlaces nuevos después de
corregir las URL de Supabase y comprobarlos en el dominio publicado.

| Flujo | Estado |
| --- | --- |
| Compilación TypeScript y bundle de producción para Pages | Pasó |
| Bundle: URL de Pages compilada y `localhost:3000` ausente | Pasó |
| Carga de la página pública | Pasó en el dominio correcto; muestra versión ya publicada antes de este cambio |
| Registro y repetición de contraseña | Validación de código/build; envío real pendiente |
| Confirmación de correo en GitHub Pages | Pendiente de configuración Supabase y cuenta de prueba |
| Recuperación y actualización de contraseña | Pendiente de cuenta de prueba |
| Edición de perfil | Pendiente de cuenta de prueba |
| Búsqueda de jugadores | Pendiente de dos perfiles reales |
| Crear partido, solicitar y aprobar entre dos cuentas | Pendiente |
| Seguridad RLS ante usuario no organizador | Pendiente de prueba de integración |
| Funciones sociales no implementadas | No aplicable; ver matriz de paridad |
