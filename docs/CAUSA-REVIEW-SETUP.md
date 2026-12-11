# Causa — configuración previa a la prueba

La rama de prueba no debe fusionarse ni desplegarse hasta completar estas variables y aplicar la migración.

## Cloudflare Turnstile (plan Free)
1. Crear un widget Turnstile para el dominio de prueba de Causa y localhost si se probará localmente.
2. Guardar la Site Key como variable de build de Netlify: `VITE_TURNSTILE_SITE_KEY`.
3. Guardar la Secret Key como secreto de Supabase Edge Functions: `TURNSTILE_SECRET_KEY`.
4. No colocar nunca la Secret Key en GitHub ni en el frontend.

## Supabase Edge Function secrets
Configurar:
- `CAUSA_REVIEWER_EMAIL=Kevinriera27@gmail.com`
- `CAUSA_PUBLIC_URL=https://<dominio-de-causa>`
- `TURNSTILE_SECRET_KEY=<secret-key>`

Supabase ya proporciona `SUPABASE_URL`, `SUPABASE_ANON_KEY` y `SUPABASE_SERVICE_ROLE_KEY` al runtime de Edge Functions.

## Correo del revisor
El correo de acceso se envía con Supabase Auth OTP/Magic Link. Configurar SMTP del proyecto, plantilla de Magic Link y URL permitida:
`https://<dominio-de-causa>/review.html`
La cuenta revisora debe existir en Auth y estar en `public.causa_admins`. El código valida además que el correo autenticado sea exactamente `Kevinriera27@gmail.com`.

## Base de datos y funciones
1. Aplicar la migración `20261210_causa_demo_reviews.sql`.
2. Desplegar las funciones `submit-demo-review`, `review-demo-case`, `issue-approved-demo` y `get-demo-review-status`.
3. Mantener las funciones existentes `register-certificate`, `causa-issue-certificate` y `verify-certificate`; no sustituirlas.
4. La emisión solo se ejecuta después de la aprobación del usuario revisor, valida PDF y SHA-256 y reutiliza el mismo ID determinista para reintentos.

## Antes de producción
- Esta rama genera constancias de demostración; no permisos oficiales.
- Probar primero con datos ficticios.
- Verificar el QR y la transacción en ME Hub Mainnet.
- No ejecutar pruebas de emisión repetidas: cada certificado usa gas MEC real.
- Configurar notificaciones al solicitante si se desea correo automático de correcciones; el estado también se actualiza en la página mediante un token privado local.
