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
| Muro | Leer y crear publicaciones de texto | Publicaciones de demostración locales | Parcial |
| Reacciones, comentarios e historias | No implementados | Demostración local | No |
| Equipos y torneos | No implementados | Demostración local | No |
| Chat | No implementado | Demostración local | No |
| Notificaciones | No implementadas en web | Firebase Messaging en el shell conectado; actividad de demo local | No |
| Fotos y archivos | Sin buckets de Storage configurados | Fotos locales en la demo | No |
| Reportes, bloqueos y moderación | No implementados | Reportes locales en la demo | No |
| Pasaporte, historial verificable y PDF | No implementados | Estadísticas de demostración | No |
| Borrado de cuenta | No disponible en web | Existe en el shell Firebase, sujeto a reautenticación | No |

## Esquema Supabase observado

El backend de producción contiene `profiles`, `player_sports`, `posts`,
`matches` y `match_participants`. Las solicitudes de partidos y sus decisiones
usan RPC transaccionales y políticas RLS. No se encontraron buckets de Storage
ni funciones Edge. El esquema actual no respalda equipos, torneos, chats,
reacciones, comentarios, notificaciones, archivos ni moderación.

No usar `DemoStore`, `SharedPreferences` ni fixtures como fuente de datos de
producción. La paridad pendiente requiere definir el modelo de datos,
autorización/RLS, interfaz web, migraciones y pruebas para cada función.
