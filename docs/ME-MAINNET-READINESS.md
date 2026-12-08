

## 8. Independent check of public official documentation (7 December 2026)

The public documentation was checked separately rather than treating the unanswered support request as the only source:

- The official JavaScript SDK source has a `MAIN_NET_CONFIG` with Hub and Rollup REST/RPC/gRPC endpoints, but it does **not** define `evmRpcUrl` or `evmChainId` for mainnet. Its only explicit EVM default is the testnet endpoint and chain ID 400. Source: https://github.com/openmetaearth/meta-earth-js-sdk/blob/a56f3e936396de8689c2fc8667ad7306765eee9f/src/config/define.ts
- The official Python SDK also defines mainnet Hub and Rollup endpoints but leaves the EVM RPC URL and EVM chain ID unset. It explicitly describes its network defaults as not guessing chain IDs. Source: https://github.com/openmetaearth/meta-earth-python-sdk/blob/b864e6f13215cb9bdf4c759707fe6a1bfc9c3bb9/src/meta_earth_sdk/config.py
- The official SDK README says mainnet EVM operations require explicit `evmRpcUrl` and `evmChainId`, and cautions that its EVM write flow has not been validated by a live mainnet deployment. Source: https://github.com/openmetaearth/meta-earth-js-sdk
- The public ME Pass Open Platform announcement describes developer identity authorization, application submission, review, and listing inside ME Pass. It does not publish a wallet signing API, EIP-1193 guarantee, WalletConnect project setup, or signing scopes. Source: https://www.mec.me/en-US/developer-blog/me-pass-open-platform-is-now-live-calling-all-developers-to
- The public ME account documentation confirms ME Pass is the official wallet and offers transaction-signing services, but does not specify a DApp-facing provider or developer signing API. Source: https://github.com/openmetaearth/me-docs/blob/main/docs/getting-started-for-developers/account-details.md
- The public network guide lists the Cosmos/Hub mainnet chain identifier `me-chain`; that must not be substituted for the EVM numeric chain ID. Source: https://github.com/openmetaearth/me-docs/blob/main/docs/development-guides/for-developers.md

**Conclusion from this independent check:** We can independently confirm the need for explicit mainnet EVM RPC and chain ID configuration, and we can independently confirm the Cosmos/Hub identifiers and testnet EVM settings. We cannot responsibly derive the official EVM mainnet RPC URL from the published Hub CometBFT RPC endpoint, infer a browser wallet provider from ME Pass being a wallet, or invent Open Platform signing permissions. Those are genuine undocumented integration details, not merely values we have overlooked.

The only viable next steps without a support reply are to use the official Open Platform submission/approval process, inspect the actual ME Pass DApp browser/extension for an exposed standard provider without requesting secrets, and test any candidate public RPC strictly with read-only `eth_chainId` / `eth_blockNumber` checks before configuring it. Do not deploy or send funds during discovery.
