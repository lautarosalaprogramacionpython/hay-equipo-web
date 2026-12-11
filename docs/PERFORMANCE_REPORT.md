# Informe de rendimiento

## Última validación

- `npm test`: 18 pruebas aprobadas.
- `npm run build`: TypeScript y Vite aprobados.
- `git diff --check`: sin errores de whitespace.

## Bundle

Vite mantiene `SocialHub` como chunk diferido/lazy.
No se incorporaron librerías de animación o PDF nuevas; se reutiliza CSS y las APIs nativas del navegador.
Vite informa que el bundle principal supera 500 kB antes de compresión. Se considera una mejora futura dividir dependencias grandes en chunks adicionales.

## Accesibilidad y movimiento

- Controles visibles con estados de foco.
- Etiquetas de búsqueda y acciones de administración.
- Navegación móvil compatible con pulgar.
- Animaciones desactivadas con `prefers-reduced-motion`.
