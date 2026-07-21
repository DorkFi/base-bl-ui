# Environment — Env Vars & Config

## Env Vars

Create `.env` from `.env.example` and set:

| Variable | Use | Default |
|----------|-----|---------|
| `VITE_LENDING_POOL_ADDRESS_MAINNET` | LendingPool on Base mainnet | required for Base markets |
| `VITE_LENDING_ORACLE_MAINNET` | ChainlinkOracleRouter on Base | required for Base prices |
| `VITE_WAD_ADDRESS_MAINNET` | WAD SToken on Base | optional until WAD listed |
| `VITE_LENDING_POOL_ADDRESS_SEPOLIA` | LendingPool on Base Sepolia | `chains.ts` |
| `VITE_LENDING_ORACLE_SEPOLIA` | Oracle on Base Sepolia | `chains.ts` |
| `VITE_BASE_RPC_URL` | Base mainnet RPC | `https://mainnet.base.org` |
| `VITE_BASE_SEPOLIA_RPC_URL` | Base Sepolia RPC | `https://sepolia.base.org` |
| `VITE_ONCHAINKIT_API_KEY` | Coinbase Developer Platform public API key (Smart Wallet) | — |
| `VITE_DEPOSIT_RELAYER_URL` | Optional permit deposit relayer | — |

### Priority

- **Lending pool**: env var overrides config when set.
- **Oracle**: env var overrides config when set.
- **RPC**: env var overrides default when set.

## Chain Config

Defined in `src/config/chains.ts`.

### Base mainnet (`8453`)

Canonical listing tokens (also see [deployment/base-mainnet.md](./deployment/base-mainnet.md)):

| Symbol | Address |
|--------|---------|
| USDC | `0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913` |
| WETH | `0x4200000000000000000000000000000000000006` |
| cbBTC | `0xcbB7C0000aB88B473b1f5aFd9ef808440eed33Bf` |
| WAD | from `VITE_WAD_ADDRESS_MAINNET` |

- `oracleWritable: false` (Chainlink read-only)
- Pool/oracle placeholders are `0x0` until env is set
- Preferred wallet chain stays on **Base Sepolia** until mainnet pool env is configured

### Base Sepolia (`84532`)

Testnet mintable ATokens + MockOracle (`oracleWritable: true`). See `baseSepoliaConfig` in `chains.ts`.

## Address Resolution

| Chain | Lending Pool | Oracle |
|-------|--------------|--------|
| Base (8453) | `env.lendingPoolAddressMainnet` (must be non-zero) | `env.oracleAddressMainnet` |
| Base Sepolia (84532) | `env.lendingPoolAddressSepolia ?? config` | `env.oracleAddressSepolia ?? config` |
| Hedera / Monad testnets | config (env override where present) | config |

## Debug Page

At `/debug` you can see:

- Current chain ID and config name
- Resolved contract addresses (and whether from env or config)
- `totalMarkets()`, `paused()`
- Raw `marketIdByToken` results per token (status, marketId, error)

Use this to verify addresses and diagnose Pending markets.
