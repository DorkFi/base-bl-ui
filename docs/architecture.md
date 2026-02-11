# Architecture — App Structure & Data Flow

## Overview

The DorkFi Base UI is a React + Vite + TypeScript app that talks to LendingPoolV2 via wagmi/viem. It uses on-chain reads for market data, portfolio, and health factor, and write hooks for deposit/withdraw/borrow/repay/liquidate.

## Tech Stack

| Layer | Tech |
|-------|------|
| Build | Vite |
| UI | React 18, Tailwind |
| Routing | React Router |
| Web3 | wagmi, viem |
| Wallet | OnchainKit (Coinbase Smart Wallet) + injected wallets |
| State | TanStack Query (via wagmi) |

## Directory Structure

```
src/
├── config/          # Chain config (chains.ts)
├── contracts/       # ABIs, addresses, lendingPool hooks
├── domain/         # Domain logic (risk, markets)
├── pages/           # Route components
├── providers/       # Web3 providers
├── runtime/         # Env vars (env.ts)
├── ui/              # Shared components
├── main.tsx         # Entry
└── router.tsx       # Routes
```

## Routes

| Path | Component | Purpose |
|------|-----------|---------|
| `/` | Redirect | → `/markets` |
| `/markets` | MarketsPage | Markets table, portfolio summary |
| `/storybook` | StorybookPage | Component stories (Card, Metric, etc.) |
| `/markets/:marketId` | MarketDetailPage | Supply/borrow forms for one market |
| `/portfolio` | PortfolioPage | User positions |
| `/liquidate` | LiquidatePage | Liquidatable users |
| `/debug` | DebugPage | Chain config, contract addresses, raw reads |

## Key Components

| Component | Role |
|-----------|------|
| `AppShell` | Header, nav, WalletBar, NetworkBanner |
| `WalletBar` | Connect wallet, balance, address |
| `NetworkBanner` | Warns when on wrong network |
| `Card` | Section container |
| `Metric` | Label + value (+ optional hint) |

## Data Flow

### Contract Reads

- **useMarkets()** — Resolves `marketIdByToken` for each config token; builds list with `marketId` (or null if Pending).
- **useMarketTotalDeposits / useMarketTotalBorrows / useAvailableLiquidity** — Per-market stats.
- **useOraclePrice** — Oracle price for a market (8 decimals).
- **useHealthFactor / useGlobalUser** — Portfolio summary.
- **useSupplyBalance / useBorrowBalance** — User positions per market.

### Address Resolution

- `lendingPoolAddress(chainId)` — From `VITE_LENDING_POOL_ADDRESS_SEPOLIA` or config.
- `oracleAddress(chainId)` — From `VITE_LENDING_ORACLE_SEPOLIA` or config.
- `getChainConfig(chainId)` — Chain metadata + tokens from `chains.ts`.

### Contract Writes

- `deposit`, `withdraw`, `borrow`, `repay` — ERC20 approve + LendingPool call.
- `liquidateCrossMarket` — Repay debt, seize collateral.
- All go through wagmi `useWriteContract` + `useWaitForTransactionReceipt`.

## Supported Networks

- **Base Sepolia** (chainId 84532) — primary testnet
- **Base** (chainId 8453) — mainnet (when configured)

## Config

Chain config lives in `src/config/chains.ts`:

- `chainId`, `name`, `rpcUrl`, `blockExplorer`
- `contracts.lendingPool`, `contracts.oracle`
- `tokens` — `Record<address, { symbol, decimals }>`

Market IDs are resolved on-chain via `marketIdByToken(token)` — they are not stored in config.
