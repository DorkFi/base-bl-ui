# Base mainnet — production listing checklist

Initial markets:

| Symbol | Address | Notes |
|--------|---------|--------|
| USDC | `0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913` | Canonical Base USDC (EIP-2612 permit) |
| WETH | `0x4200000000000000000000000000000000000006` | ETH exposure via wrapped ETH |
| cbBTC | `0xcbB7C0000aB88B473b1f5aFd9ef808440eed33Bf` | Needs BTC/USD (or cbBTC) Chainlink feed |
| WAD | *(deploy SToken)* | Set `VITE_WAD_ADDRESS_MAINNET` after deploy |
| ETH `0x0` | **Deferred** | LendingPoolV2 has no native `msg.value` path yet — use WETH |

UI token map lives in `src/config/chains.ts` (`BASE_MAINNET_TOKENS` / `baseConfig`).

---

## 1. Protocol (`df-evm`)

Script ready: `df-evm/script/LendingPoolV2BaseMainnet.s.sol`  
Runbook: `df-evm/docs/deployment/base-mainnet.md`

- [x] Add Foundry profile + RPC for Base mainnet (`8453`) — `FOUNDRY_PROFILE=base-mainnet`, RPC `base`
- [x] Deploy script: `LendingPoolV2` + `ChainlinkOracleRouter` (sequencer on) + markets + WAD
- [x] `createMarket` for USDC, WETH, cbBTC (canonical tokens)
- [x] Deploy WAD `SToken` + `setStokenMarketId`
- [x] Wire Chainlink feeds (IDs: 0 USDC, 1 WETH, 2 cbBTC, 3 WAD)
  - [x] ETH/USD → WETH
  - [x] USDC/USD → USDC
  - [x] BTC/USD → cbBTC (`ChainlinkFeeds.BASE_BTC_USD`)
  - [x] WAD → `FixedPriceFeed` @ `$1e8`
- [ ] **Broadcast** deploy (dry-run first); set soft-launch caps via env
- [ ] Transfer ownership to multisig; document pauser/admin roles
- [ ] Verify contracts on Basescan
- [ ] Record addresses in this doc (pool, oracle, WAD, market IDs)

### Address sheet (fill after deploy)

| Contract | Address |
|----------|---------|
| LendingPool | |
| ChainlinkOracleRouter | |
| WAD (SToken) | |
| USDC marketId | |
| WETH marketId | |
| cbBTC marketId | |
| WAD marketId | |

---

## 2. App (`base-bl-ui`)

Already done / partially done:

- [x] `baseConfig` (chainId `8453`) with USDC / WETH / cbBTC
- [x] `oracleWritable: false` (no mock `setPrice` on mainnet)
- [x] Gas Station gated off when no ATokens (`isFaucetEnabled`)
- [x] Env hooks for pool / oracle / WAD
- [x] Preferred chain defaults to Sepolia until mainnet pool env is set

Remaining:

- [ ] Set production `.env` / hosting env:
  ```bash
  VITE_LENDING_POOL_ADDRESS_MAINNET=0x…
  VITE_LENDING_ORACLE_MAINNET=0x…
  VITE_WAD_ADDRESS_MAINNET=0x…
  VITE_BASE_RPC_URL=https://…   # prefer dedicated RPC
  VITE_ONCHAINKIT_API_KEY=…
  ```
- [ ] Confirm Markets shows **Active** (not Pending) via `/debug` `marketIdByToken`
- [ ] Smoke-test: supply / withdraw / borrow / repay / liquidate on each market
- [ ] Confirm Oracle page is read-only on Base
- [ ] Confirm Gas Station shows “not available” on Base

---

## 3. Ops / launch

- [ ] External audit complete (or explicit risk acceptance)
- [ ] Liquidation monitoring / keeper
- [ ] Stale oracle / sequencer-down alerts
- [ ] Soft launch with tight caps → raise caps
- [ ] Incident runbook (pause, oracle swap, cap changes)

---

## 4. Explicit non-goals (this launch)

- Native ETH market at `address(0)` — requires pool + UI native deposit/repay
- Testnet faucet / MockOracle on mainnet
- Discovering markets solely from `markets()` without UI config (still config-driven)
