# Configurar la wallet emisora de Causa

Causa usa una wallet de servicio separada de la wallet personal de quien usa la app. La clave privada se guarda exclusivamente como secreto de Supabase Edge Functions; no debe aparecer en el frontend, Netlify, GitHub, capturas ni mensajes.

## Secretos requeridos en Supabase

Supabase Dashboard → proyecto Causa → Edge Functions → Secrets:

- `CAUSA_SIGNER_PRIVATE_KEY`: clave privada de la wallet de servicio (hexadecimal, con o sin prefijo `0x`).
- `ME_EVM_RPC_URL`: RPC HTTPS de ME Network para la red objetivo.
- `ME_EVM_CHAIN_ID`: chain ID exacto de la red; actualmente el código base usa 400 como configuración de testnet, debe confirmarse con el RPC.
- `ME_CAUSA_REGISTRY_ADDRESS`: dirección del contrato de registro de Causa.
- `ME_TX_VALUE_WEI`: valor en wei para la transferencia de registro; actualmente `1000000000000` (0.000001 de moneda nativa si tiene 18 decimales).

No usar la clave de una wallet con fondos personales. Confirmar que la dirección derivada de la clave sea la wallet emisora prevista y que esté autorizada en el contrato.

## Comprobación de solo lectura

La Edge Function `causa-wallet-status` está desplegada y solo comprueba configuración, dirección pública, saldo, chain ID y autorización del emisor. Nunca firma ni envía transacciones.

URL:
`https://ihyvsyeltdkonepihelz.supabase.co/functions/v1/causa-wallet-status`

Después de configurar los secretos, abrir esa URL. `ready: true` indica que la wallet y el contrato están configurados y que el emisor está autorizado. Si muestra `missingSecrets`, configurar los secretos indicados. Si `authorizedIssuer` es `false`, autorizar la wallet emisora desde el propietario del contrato.

## Seguridad y estado

La función de estado es pública pero de solo lectura; no acepta claves ni órdenes de transacción. La emisión automática aún requiere integrar autenticación de usuarios y un proceso de emisión idempotente que valide un certificado aprobado antes de firmar. No activar el envío de transacciones hasta completar esa protección.
