# HydraCare — Next.js Full Stack

Aplicación full stack en una sola app con:

- Next.js App Router
- Auth.js / NextAuth con Google OAuth
- Sesión persistente en base de datos con Prisma
- Prisma + PostgreSQL
- Web Push con VAPID
- Suscripciones push vinculadas al usuario autenticado
- Service Worker y manifest PWA
- UI en español

## Instalar con pnpm

```bash
pnpm install
cp .env.example .env.local
pnpm generate:vapid
pnpm prisma:migrate
pnpm dev
```

## Variables necesarias

```env
DATABASE_URL="postgresql://USER:PASSWORD@HOST:5432/DATABASE?schema=public"

AUTH_SECRET="genera-un-secreto-largo-con-openssl-rand-base64-32"
AUTH_URL="http://localhost:3000"
AUTH_TRUST_HOST="true"
AUTH_GOOGLE_ID=""
AUTH_GOOGLE_SECRET=""

NEXT_PUBLIC_VAPID_PUBLIC_KEY="..."
VAPID_PUBLIC_KEY="..."
VAPID_PRIVATE_KEY="..."
VAPID_SUBJECT="mailto:admin@tu-dominio.com"

CRON_SECRET="super-secret"
NEXT_PUBLIC_APP_URL="http://localhost:3000"
```

## Google OAuth

En Google Cloud Console crea un OAuth Client para aplicación web y agrega estos redirect URIs:

```txt
http://localhost:3000/api/auth/callback/google
https://tu-dominio.com/api/auth/callback/google
```

Guarda el client id en `AUTH_GOOGLE_ID` y el secret en `AUTH_GOOGLE_SECRET`.

## Recordatorios multidispositivo

Las notificaciones quedan vinculadas a la cuenta autenticada. Por seguridad del navegador, cada dispositivo debe conceder permiso una vez. Después de eso, el backend enviará el recordatorio a todos los dispositivos activos de ese usuario.

## Cron de recordatorios

Llama este endpoint con un scheduler externo o Vercel Cron:

```http
POST /api/reminders/dispatch
Authorization: Bearer TU_CRON_SECRET
```

## Cambios principales de esta versión

- Se eliminó la dependencia de `localStorage` para identificar el perfil.
- El perfil de hidratación ahora pertenece al usuario de Google.
- Las rutas de API verifican sesión antes de leer o escribir datos.
- Las suscripciones push se guardan por perfil autenticado.
- El dispatch de recordatorios evita consultar logs perfil por perfil y agrupa registros por fecha local.

## Animación 3D de mantarraya

Esta versión usa Three.js y el modelo GLB en:

```txt
public/models/manta-ray.glb
```

La animación aparece durante aproximadamente 4 segundos al registrar agua, comida, peso, creatina tomada o completar un pendiente. El recorrido se calcula aleatoriamente desde un borde de la pantalla hacia el borde opuesto, con movimiento de nado.
