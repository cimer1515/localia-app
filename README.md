# CAUSA — preparación y certificación de negocios

CAUSA ayuda a emprendedores a preparar la apertura de un negocio: organiza los datos del establecimiento, genera checklists, permite diseñar el croquis y la señalética, y acompaña un expediente por revisión, correcciones y aprobación de una entidad.

La entidad es quien aprueba o solicita correcciones. La entidad de demostración de CAUSA es ficticia y sus constancias no son permisos oficiales.

## Flujo de certificados

1. El usuario completa los datos y el croquis del establecimiento.
2. La entidad revisa el expediente y puede solicitar correcciones.
3. Solo después de la aprobación se genera el PDF final.
4. CAUSA calcula SHA-256 sobre los bytes del PDF final.
5. Un administrador autenticado inicia sesión en `/admin.html`; la sesión del mismo sitio también sirve para guardar desde el expediente.
6. Supabase Edge Functions firman desde la billetera de CAUSA, despliegan automáticamente el contrato Registry si aún no existe, registran el ID opaco y el SHA-256 en ME Hub Mainnet, y guardan el PDF en Supabase Storage privado.
7. El QR abre el verificador, que compara el hash del PDF almacenado y consulta el registro en ME Hub Mainnet.

La clave privada nunca se expone al navegador ni se guarda en GitHub o Netlify.

## ME Hub Mainnet

- RPC EVM: `https://hub-json-rpc.me-network.me`
- EVM Chain ID: `2404` (`0x964`)
- Gas token: MEC
- Explorador: `https://explorer.mec.me/en-US/`

La dirección EVM se deriva de la subcuenta ETH-derived de ME Pass. La dirección Cosmos `me1...` no sustituye la dirección EVM `0x...`.

## Supabase secrets

Configura únicamente en Supabase → Edge Functions → Secrets:

- `ME_EVM_RPC_URL=https://hub-json-rpc.me-network.me`
- `ME_EVM_CHAIN_ID=2404`
- `ME_EVM_NETWORK=mainnet`
- `CAUSA_SIGNER_PRIVATE_KEY=<clave EVM privada de CAUSA>`
- `ME_TX_VALUE_WEI=1000000000000`

No copies la clave privada a Vite, al navegador, GitHub, Netlify ni al chat. La dirección del contrato se guarda automáticamente en `causa_network_config` después del despliegue.

Solo cuentas autenticadas en Supabase Auth y registradas en `causa_admins` pueden emitir certificados.

## Seguridad y límites

- Los documentos PDF y los datos personales permanecen fuera de la blockchain.
- En ME Hub solo se registran un identificador opaco, el SHA-256 y metadatos mínimos.
- Una transacción blockchain prueba integridad y registro; no convierte una constancia demo en permiso legal.
- Las transacciones Mainnet consumen MEC real para gas.
- El flujo de generación PDF se mantiene separado de la operación blockchain; el registro se hace al guardar el certificado aprobado.

## Desarrollo

- Frontend: JavaScript + Vite
- Backend: Supabase Edge Functions
- Contrato: Solidity
- PDF: pdf-lib
- QR: qrcode

```bash
npm install
npm run dev
npm run build
npm test
```

Netlify no forma parte de los pasos de integración blockchain; los cambios de frontend deben desplegarse solo después de revisar y autorizar el PR correspondiente.

## Estado del prototipo

CAUSA es un prototipo de hackathon. Los requisitos son orientativos. La entidad de demostración no representa a un organismo público ni emite permisos oficiales. Los permisos reales dependen de la autoridad competente.
