# Paridad móvil/web — Hay Equipo

## Alcance comprobado

La aplicación web activa está en `frontend/` y usa React, TypeScript y Supabase.
La referencia Flutter está en `legacy/flutter/`. No hay un backend compartido:
Flutter autentica con Firebase, mientras la web usa Supabase. El modo de
demostración de Flutter guarda la mayoría de sus datos en `SharedPreferences`
y contiene datos semilla; esos datos no son usuarios ni actividad reales.

El producto web vigente está orientado a pádel y tenis. No se amplía aquí a
otros deportes basándose únicamente en pantallas locales de demostración.

## Matriz de funciones

| Función | Web | Flutter de referencia | Estado de paridad |
| --- | --- | --- | --- |
| Registro e inicio de sesión | Supabase por correo/contraseña; confirmación y recuperación | Firebase Email/Google/teléfono | Parcial; proveedores e identidades no se comparten |
| Perfil | Nombre, bio, zona y deportes/nivel/modalidad en Supabase | El shell conectado guarda nombre y bio en Firestore; perfil deportivo de la demo es local | Parcial |
| Buscar jugadores | Consulta perfiles y deportes reales; búsqueda de texto básica | Búsqueda sobre jugadores semilla/locales | Parcial |
| Partidos | Crear partidos, solicitar lugar y aprobar/rechazar solicitudes mediante Supabase | Flujo de demostración local | Parcial; web no cubre resultados verificados ni estadísticas |
| Muro | Publicaciones de texto/foto, reacciones y comentarios en Supabase | Publicaciones de demostración locales | Parcial |
| Historias | Fotos con vencimiento a las 24 horas en Supabase Storage | Demostración local | Parcial |
| Equipos | Crear equipo, solicitar ingreso y aceptar/rechazar integrantes con RLS | Demostración local | Parcial |
| Torneos | Publicar torneo gratuito, solicitar inscripción y decidir cupos transaccionalmente | Demostración local | Parcial |
| Chat | Mensajes directos Supabase; lectura limitada a participantes por RLS | Demostración local | Parcial |
| Notificaciones | Actividad en Supabase; actualización periódica y avisos opcionales del navegador | Firebase Messaging en el shell conectado; actividad de demo local | Parcial |
| Fotos y archivos | Bucket privado, fotos de publicaciones e historias, enlaces firmados | Fotos locales en la demo | Parcial |
| Reportes, bloqueos y moderación | No implementados | Reportes locales en la demo | No |
| Pasaporte, historial verificable y PDF | No implementados | Estadísticas de demostración | No |
| Borrado de cuenta | No disponible en web | Existe en el shell Firebase, sujeto a reautenticación | No |

## Esquema Supabase observado

El backend de producción contiene las tablas de perfiles, deportes, partidos,
publicaciones y participantes, además de equipos, torneos, conversaciones,
mensajes directos, reacciones, comentarios, historias y notificaciones. Las
solicitudes de partidos e inscripciones a torneos usan RPC transaccionales y
políticas RLS. `community-media` es un bucket privado para imágenes. No incluye
moderación, archivos adjuntos al chat ni notificaciones web push cuando el
navegador está cerrado.

No usar `DemoStore`, `SharedPreferences` ni fixtures como fuente de datos de
producción. La paridad funcional con Flutter sigue siendo parcial. Los flujos
sociales recién conectados todavía requieren pruebas de aceptación con dos
cuentas reales antes de invitar usuarios.
