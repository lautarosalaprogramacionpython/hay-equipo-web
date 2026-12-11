# Informe de rediseño de producto

## Estado actual

Se mantiene React, TypeScript, Vite y Supabase. La aplicación autenticada usa una estructura social con navegación lateral en escritorio y navegación inferior en móvil.

## Implementado

- Shell social responsive.
- Panel derecho con próximos partidos, jugadores sugeridos y acceso al pasaporte.
- Encabezados específicos por sección en lugar de un banner repetido.
- Herramientas de publicación con edición y eliminación propias.
- Confirmación antes del borrado.
- Historias horizontales con anillos y visor completo con navegación siguiente/anterior.
- Modo claro y oscuro persistente.
- Filtros reales de jugadores y partidos por deporte, modalidad, nivel, zona y fecha.
- Estados vacíos con acciones útiles.
- Animaciones y microinteracciones con fallback para movimiento reducido.

## Datos y seguridad

No se agregaron usuarios, partidos, resultados, likes ni visualizaciones ficticias.
Las publicaciones, historias, perfiles y partidos siguen usando Supabase.
Las políticas RLS existentes siguen siendo la frontera de escritura y lectura.

## Pendiente verificado

- Prueba extremo a extremo entre dos cuentas reales.
- Google OAuth con credenciales de Google Cloud y configuración del proveedor en Supabase.
- Informe PDF descargable y tarjeta deportiva compartible.
- PDF, gráfico y tarjeta deben construirse exclusivamente desde resultados oficiales.
- Notificaciones push con la aplicación cerrada.
