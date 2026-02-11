# Environment — Env Vars & Config

## Env Vars

Create `.env` from `.env.example` and set:

| Variable | Use | Default |
|----------|-----|---------|
| `VITE_LENDING_POOL_ADDRESS_SEPOLIA` | LendingPool on Base Sepolia | `chains.ts` |
| `VITE_LENDING_POOL_ADDRESS_MAINNET` | LendingPool on Base mainnet | — |
| `VITE_LENDING_ORACLE_SEPOLIA` | Oracle on Base Sepolia | `chains.ts` |
| `VITE_BASE_RPC_URL` | Base mainnet RPC | `https://mainnet.base.org` |
| `VITE_BASE_SEPOLIA_RPC_URL` | Base Sepolia RPC | `https://sepolia.base.org` |

### Priority

- **Lending pool**: env var overrides config when set.
- **Oracle**: env var overrides config when set.
- **RPC**: env var overrides default when set.

## Chain Config

Defined in `src/config/chains.ts`:

```ts
baseSepoliaConfig = {
  chainId: 84532,
  name: 'Base Sepolia',
  rpcUrl: 'https://sepolia.base.org',
  blockExplorer: 'https://sepolia.basescan.org',
  contracts: {
    lendingPool: '0x1edF25C0ba4206b066dF5c50aAA8E2987c6057ab',
    oracle: '0x10aECb105cb4dEa3d36F0B47cc30494065E88873',
  },
  tokens: {
    '0x036CbD53842c5426634e7929541eC2318f3dCF7e': { symbol: 'USDC', decimals: 6 },
    '0xcbB7C0006F23900c38EB856149F799620fcb8A4a': { symbol: 'cbBTC', decimals: 8 },
    '0x808456652fdb597867f38412077A9182bf77359F': { symbol: 'EURC', decimals: 6 },
  },
};
```

## Address Resolution

| Chain | Lending Pool | Oracle |
|-------|--------------|--------|
| Base Sepolia (84532) | `env.lendingPoolAddressSepolia ?? config.contracts.lendingPool` | `env.oracleAddressSepolia ?? config.contracts.oracle` |
| Base (8453) | `env.lendingPoolAddressMainnet` | — |
| Other | — | — |

## Debug Page

At `/debug` you can see:

- Current chain ID and config name
- Resolved contract addresses (and whether from env or config)
- `totalMarkets()`, `paused()`
- Raw `marketIdByToken` results per token (status, marketId, error)
- Env vars (only when on a supported network)

Use this to verify addresses and diagnose Pending markets.
