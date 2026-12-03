-- Temporary CAUSA certificate test mode: store the PDF and SHA-256 before blockchain is enabled.
-- Null tx_hash/chain_id/issuer_wallet mean the certificate is not yet anchored on ME Network.
alter table public.causa_certificates
  alter column tx_hash drop not null,
  alter column chain_id drop not null,
  alter column issuer_wallet drop not null;
