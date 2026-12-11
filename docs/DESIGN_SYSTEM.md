# Sistema de diseño — Hay Equipo

## Identidad

- Azul eléctrico: `#245BFF`
- Azul profundo: `#10234D`
- Azul claro: `#EEF3FF`
- Verde lima: `#D9FF66`
- Fondo: `#F5F7FA`
- Texto: `#263247`
- Secundario: `#667085`
- Borde: `#E4E9F2`

El tema claro es la base. El modo oscuro es una preferencia persistente del usuario y conserva la jerarquía visual.

## Arquitectura de la app autenticada

En escritorio:

- Navegación lateral fija con Inicio/comunidad, partidos, jugadores, pasaporte y perfil.
- Columna central con contenido social y herramientas deportivas.
- Panel contextual derecho con próximos partidos, jugadores sugeridos y acceso al pasaporte.

En móvil:

- Navegación inferior con cinco accesos principales.
- Contenido a ancho completo.
- Panel lateral oculto.
- Historias horizontales y visor a pantalla completa.

## Interacciones

- Transiciones de 150–250 ms.
- Entrada progresiva de tarjetas.
- Hover discreto sin desplazamientos exagerados.
- Confirmación visual antes de eliminar publicaciones.
- Satisfacción visual al reaccionar.
- Estados de carga y vacíos con una acción concreta.
- `prefers-reduced-motion` desactiva animaciones y desplazamientos.

## Componentes sociales

- Composer con límites y vista multimedia real.
- Tarjeta de publicación propia con edición y eliminación.
- Historia circular con anillo azul y visor siguiente/anterior.
- Comentarios y reacciones conectados a Supabase.
- Chat multimedia existente dentro de la comunidad.

## Contenido deportivo

Los partidos muestran deporte, modalidad, zona, nivel, fecha y cupos reales.
Las estadísticas se construyen desde resultados confirmados; esta implementación no presenta totales simulados.
