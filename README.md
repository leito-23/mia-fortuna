# Mia Fortuna ♥ — biblioteca de manhwas BL

React + Vite · Supabase (Postgres, Auth, Storage) · PDF.js · GitHub Pages. Costo: S/ 0, sin tarjeta.

## Límites gratuitos de Supabase (dic. 2026; verifícalos en supabase.com/pricing)
1 GB de archivos · 5 GB de transferencia/mes · 500 MB de base de datos · 50 MB por archivo · pausa tras 1 semana sin actividad (el workflow `keepalive` lo evita).

## Configuración paso a paso
1. Crea una cuenta en supabase.com (sin tarjeta) y un proyecto nuevo.
2. **SQL Editor** → pega y ejecuta `supabase/migrations/001_init.sql`.
3. **Authentication → Users → Add user**: tu correo y contraseña (marca "Auto confirm"). En **Authentication → Sign In / Providers** desactiva "Allow new users to sign up".
4. En el SQL Editor te das permisos de administradora (cambia el correo):
   `insert into public.admins select id from auth.users where email='tu@correo.com';`
5. **Project Settings → API**: copia la *Project URL* y la clave **anon public** (NUNCA la `service_role`).
6. `cp .env.example .env`, pega ambos valores, luego `npm install` y `npm run dev`.
7. Entra a `/#/admin`, crea un manhwa, súbele portada y PDF.

## Publicar en GitHub Pages
1. Sube el código a un repositorio (los PDF NO van al repo; `.env` está en `.gitignore`).
2. Settings → Secrets and variables → Actions: crea `VITE_SUPABASE_URL` y `VITE_SUPABASE_ANON_KEY`.
3. Settings → Pages → Source: **GitHub Actions**. Cada push a `main` despliega. Subir capítulos NO requiere redesplegar.

## Cambiar de proveedor de archivos
Todo el acceso a archivos está en `src/lib/storage.js`. Reescribe `upload`, `url` y `remove` para R2/B2.
