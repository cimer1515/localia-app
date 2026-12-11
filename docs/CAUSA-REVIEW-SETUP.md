# Causa — revisión por correo y emisión aprobada

## Estado actual

- SMTP de Brevo, Site URL y Redirect URLs de Supabase Auth: configurados por el usuario.
- La cuenta revisora `kevinriera27@gmail.com` existe en Supabase Auth y está incluida en `public.causa_admins`.
- Migración `20261210_causa_demo_reviews.sql`: aplicada en el proyecto Supabase `causa-certificados`.
- Edge Functions nuevas desplegadas y activas:
  - `submit-demo-review` (JWT público desactivado; protegido por Turnstile y validación del servidor).
  - `review-demo-case` (JWT obligatorio).
  - `issue-approved-demo` (JWT obligatorio).
  - `get-demo-review-status` (token privado de expediente).
- Las funciones existentes de registro/verificación de certificados se conservan y se reutilizan.
- El PR #21 permanece como borrador; no se ha fusionado ni desplegado en Netlify.

## Variables de entorno

El usuario indicó que los parámetros están conectados correctamente. La implementación espera:

- `CAUSA_REVIEWER_EMAIL=Kevinriera27@gmail.com`
- `CAUSA_PUBLIC_URL=<URL pública de Causa>`
- `TURNSTILE_SECRET_KEY` en secretos de Supabase.
- `VITE_TURNSTILE_SITE_KEY` como variable de build del frontend.

Supabase proporciona al runtime `SUPABASE_URL`, `SUPABASE_ANON_KEY` y `SUPABASE_SERVICE_ROLE_KEY`. Nunca se deben copiar secretos a GitHub ni al frontend.

## Flujo operativo

1. El usuario público completa el expediente y supera Turnstile. No necesita iniciar sesión como administrador.
2. `submit-demo-review` guarda el expediente en Supabase y solicita un Magic Link para el revisor.
3. El revisor abre el enlace en `/review.html`, con su sesión autenticada de Supabase.
4. El revisor puede aprobar, solicitar correcciones o rechazar.
5. Solo una aprobación explícita habilita `issue-approved-demo`, que genera los dos PDF y llama a la función existente `register-certificate`.
6. El backend valida el revisor, el estado aprobado, los IDs deterministas y el SHA-256 del PDF antes de emitir.
7. Los reintentos comprueban los certificados ya registrados para no repetir transacciones que hayan terminado antes de un fallo parcial.
8. El solicitante consulta el estado con su token privado; al terminar, recibe enlaces temporales a los PDF.

No se inicia ninguna transacción por abrir Causa, enviar una solicitud, consultar el estado o solicitar correcciones. No se debe hacer una prueba de aprobación real sin autorización, porque el registro en ME Hub Mainnet consume MEC.

## Publicación y validación pendientes

- Ejecutar el build y la prueba visual/end-to-end cuando haya disponibilidad de créditos de Netlify.
- Revisar el PR #21 y fusionarlo solo cuando el usuario autorice la publicación.
- No ejecutar builds, previews ni despliegues de Netlify sin autorización expresa.

Esta versión genera constancias de validación técnica; no sustituye permisos ni autorizaciones emitidos por autoridades competentes.
