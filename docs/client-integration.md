# Client Integration — LendingPoolV2 & Config

This document provides everything the client/UI needs to interact with LendingPoolV2 using the deployment config. Use it together with the network config (e.g. from [Base Sepolia deployment](../deployment/base-sepolia.md#6-ui-config)).

---

## 1) Config Overview

The network config supplies:

| Field | Type | Use |
|-------|------|-----|
| `chainId` | number | Switch wallet network |
| `rpcUrl` | string | Provider for reads/writes |
| `blockExplorer` | string | Link to txs/addresses |
| `contracts.lendingPool` | string | LendingPoolV2 address |
| `contracts.oracle` | string | Oracle address (MockOracle or Chainlink adapter) |
| `tokens` | `Record<address, { symbol, decimals }>` | Token metadata for display |

**Market IDs** are not in config. They are derived on-chain via `marketIdByToken(token)`.

---

## 2) Config Schema (TypeScript)

```ts
export type NetworkConfig = {
  chainId: number;
  name: string;
  rpcUrl: string;
  blockExplorer: string;
  contracts: {
    lendingPool: `0x${string}`;
    oracle: `0x${string}`;
  };
  tokens: Record<string, { symbol: string; decimals: number }>;
};
```

---

## 3) Base Sepolia Config (Known Deployment)

Use this config for Base Sepolia testnet. For other networks, replace addresses accordingly.

```json
{
  "chainId": 84532,
  "name": "Base Sepolia",
  "rpcUrl": "https://sepolia.base.org",
  "blockExplorer": "https://sepolia.basescan.org",
  "contracts": {
    "lendingPool": "0x1edF25C0ba4206b066dF5c50aAA8E2987c6057ab",
    "oracle": "0x10aECb105cb4dEa3d36F0B47cc30494065E88873"
  },
  "tokens": {
    "0x036CbD53842c5426634e7929541eC2318f3dCF7e": { "symbol": "USDC", "decimals": 6 },
    "0xcbB7C0006F23900c38EB856149F799620fcb8A4a": { "symbol": "cbBTC", "decimals": 8 },
    "0x808456652fdb597867f38412077A9182bf77359F": { "symbol": "EURC", "decimals": 6 }
  }
}
```

### Base Sepolia Market IDs (from config script)

| Token | Address | marketId | Notes |
|-------|---------|----------|-------|
| USDC | `0x036CbD53842c5426634e7929541eC2318f3dCF7e` | 0 | $1 |
| cbBTC | `0xcbB7C0006F23900c38EB856149F799620fcb8A4a` | 1 | ~$100k |
| EURC | `0x808456652fdb597867f38412077A9182bf77359F` | 2 | ~$1.08 |

> **Note:** `marketId` depends on creation order. Always resolve via `marketIdByToken(token)` from the contract, or use the values above for this known deployment.

---

## 4) Resolving Market IDs

### From config tokens

```ts
// For each token in config, call:
const marketId = await lendingPool.read.marketIdByToken([tokenAddress]);

// Build a map: token address -> marketId
const marketIds: Record<string, bigint> = {};
for (const [tokenAddr] of Object.entries(config.tokens)) {
  const id = await lendingPool.read.marketIdByToken([tokenAddr as `0x${string}`]);
  marketIds[tokenAddr] = id;
}
```

### Get all markets

```ts
const totalMarkets = await lendingPool.read.totalMarkets();

// Iterate 0..totalMarkets-1 and read markets(marketId) for token address
// Or use marketIdByToken for each known token in config
```

---

## 5) Contract Addresses & ABIs

### Where to get ABIs

- **Foundry:** `out/LendingPoolV2.sol/LendingPoolV2.json` → `abi`
- **NToken:** `out/NToken.sol/NToken.json` → `abi`
- **MockOracle:** `out/MockOracle.sol/MockOracle.json` → `abi`
- **IOracleRouter:** `out/IOracleRouter.sol/IOracleRouter.json` → `abi` (for price reads)

### Minimal ABI for core actions

```json
[
  "function deposit(uint64 marketId, uint256 amount)",
  "function withdraw(uint64 marketId, uint256 amount)",
  "function borrow(uint64 marketId, uint256 amount)",
  "function repay(uint64 marketId, uint256 amount)",
  "function liquidateCrossMarket(uint64 debtMarketId, uint64 collateralMarketId, address user, uint256 debtAmount, uint256 minCollateralReceived)",
  "function marketIdByToken(address) view returns (uint64)",
  "function totalMarkets() view returns (uint64)",
  "function getHealthFactor(address user) view returns (uint256)",
  "function getSupplyBalance(address user, uint64 marketId) view returns (uint256)",
  "function getBorrowBalance(address user, uint64 marketId) view returns (uint256)",
  "function getMaxBorrow(address user, uint64 marketId) view returns (uint256)",
  "function getAvailableLiquidity(uint64 marketId) view returns (uint256)",
  "function getMarketTotalDeposits(uint64 marketId) view returns (uint256)",
  "function getMarketTotalBorrows(uint64 marketId) view returns (uint256)",
  "function getDepositIndex(uint64 marketId) view returns (uint256)",
  "function getNToken(uint64 marketId) view returns (address)",
  "function getGlobalUser(address user) view returns (tuple(uint256 totalCollateralValue, uint256 totalBorrowValue, uint64 lastUpdateTime))",
  "function paused() view returns (bool)",
  "function markets(uint64) view returns (tuple(address token, address nToken, uint256 totalScaledDeposits, uint256 totalScaledBorrows, uint256 depositIndex, uint256 borrowIndex, uint256 lastUpdateTime, uint256 reserves, tuple(uint256 borrowRate, uint256 slope, uint256 reserveFactor, uint256 collateralFactorBps, uint256 liquidationThresholdBps, uint256 closeFactorBps, uint256 liquidationBonusBps) params, bool exists, bool paused, uint256 marketTotalDeposits, uint256 marketTotalBorrows))"
]
```

---

## 6) Core User Flows

### Deposit

1. Ensure user is on the correct network (`chainId`).
2. Resolve `marketId` via `marketIdByToken(tokenAddress)`.
3. **Approve** the underlying token for the LendingPool:  
   `token.approve(lendingPoolAddress, amount)`.
4. Call `lendingPool.deposit(marketId, amount)`.

```ts
// viem example
await publicClient.writeContract({
  address: tokenAddress,
  abi: erc20Abi,
  functionName: 'approve',
  args: [config.contracts.lendingPool, amount],
  account,
});
await publicClient.writeContract({
  address: config.contracts.lendingPool,
  abi: lendingPoolAbi,
  functionName: 'deposit',
  args: [marketId, amount],
  account,
});
```

### Withdraw

1. Resolve `marketId`.
2. Call `lendingPool.withdraw(marketId, amount)`.
3. No approval needed (receives underlying token).

**Validation:** Withdraw must not reduce health factor below 1e18. Use `getHealthFactor` and `getSupplyBalance` to compute max safe withdraw before calling.

### Borrow

1. Resolve `marketId`.
2. Call `lendingPool.borrow(marketId, amount)`.
3. No approval needed (receives underlying token).

**Validation:** Amount must be ≤ `getMaxBorrow(user, marketId)` and ≤ `getAvailableLiquidity(marketId)`.

### Repay

1. Resolve `marketId`.
2. **Approve** the debt token for the LendingPool.
3. Call `lendingPool.repay(marketId, amount)`.
4. Excess is returned to user.

### Liquidate

1. Ensure target user has `getHealthFactor(user) < 1e18`.
2. Resolve `debtMarketId` and `collateralMarketId` from token addresses.
3. **Approve** the debt token for the LendingPool.
4. Call `lendingPool.liquidateCrossMarket(debtMarketId, collateralMarketId, user, debtAmount, minCollateralReceived)`.

---

## 7) View Functions (Reads)

| Function | Returns | Use |
|----------|---------|-----|
| `getHealthFactor(user)` | uint256 (1e18 = 1.0) | Portfolio, risk display |
| `getSupplyBalance(user, marketId)` | uint256 | Supply balance, withdraw max |
| `getBorrowBalance(user, marketId)` | uint256 | Debt, repay max |
| `getMaxBorrow(user, marketId)` | uint256 | Borrow form max |
| `getAvailableLiquidity(marketId)` | uint256 | Borrow form limit |
| `getMarketTotalDeposits(marketId)` | uint256 | Market stats |
| `getMarketTotalBorrows(marketId)` | uint256 | Market stats |
| `getDepositIndex(marketId)` | uint256 | Supply APY derivation |
| `getNToken(marketId)` | address | NToken for balance display |
| `getGlobalUser(user)` | `{ totalCollateralValue, totalBorrowValue, lastUpdateTime }` | Portfolio summary |
| `marketIdByToken(token)` | uint64 | Resolve market ID |
| `totalMarkets()` | uint64 | Market count |
| `paused()` | bool | Protocol pause |
| `markets(marketId)` | MarketData | Per-market params, paused, etc. |

### Oracle price (MockOracle / IOracleRouter)

```ts
const [price, timestamp] = await oracle.read.getPrice([marketId]);
// price: 8 decimals (1e8 = $1)
const usdValue = (balance * price) / 10n ** 8n;
```

---

## 8) Units & Scaling

| Concept | Unit | Example |
|---------|------|---------|
| Amounts | Token decimals | USDC: 6 decimals; cbBTC: 8 decimals |
| Health factor | 1e18 = 1.0 | `1.5e18` = 1.5 |
| Oracle price | 8 decimals | `1e8` = $1; `100_000e8` = $100k |
| BPS (risk params) | basis points | 8000 = 80% |

---

## 9) Custom Errors

| Error | Selector | When |
|-------|----------|------|
| `MarketNotFound` | — | Invalid marketId |
| `InvalidAmount` | — | Zero amount or failed liquidation |
| `InsufficientCollateral` | — | Borrow exceeds max |
| `InsufficientLiquidity` | — | Not enough supply liquidity |
| `InsufficientBalance` | — | Withdraw exceeds balance |
| `HealthFactorWouldViolate` | — | Withdraw/borrow would make position liquidatable |
| `NotLiquidatable` | — | Health factor ≥ 1e18 |
| `ProtocolPaused` | — | Protocol paused |
| `MarketPaused` | — | Market paused |
| `Unauthorized` | — | Not owner |
| `TransferFailed` | — | ERC20 transfer failed |

Handle these in the UI to show user-friendly messages.

---

## 10) Pre-Flight Checks

Before enabling actions:

| Check | How |
|-------|-----|
| Correct network | `chainId === config.chainId` |
| Protocol not paused | `!lendingPool.paused()` |
| Market not paused | `!markets(marketId).paused` |
| Wallet connected | From wallet provider |

---

## 11) Example: Build Market List from Config

```ts
async function buildMarkets(config: NetworkConfig, lendingPool: Contract) {
  const markets: Array<{
    token: string;
    symbol: string;
    decimals: number;
    marketId: bigint;
    nToken: string;
  }> = [];

  for (const [tokenAddr, meta] of Object.entries(config.tokens)) {
    const marketId = await lendingPool.read.marketIdByToken([tokenAddr as `0x${string}`]);
    const nToken = await lendingPool.read.getNToken([marketId]);

    markets.push({
      token: tokenAddr,
      symbol: meta.symbol,
      decimals: meta.decimals,
      marketId,
      nToken,
    });
  }

  return markets;
}
```

---

## 12) Related Docs

- [LendingPoolV2 Reference](lending-pool-v2.md) — Contract behavior, risk params, events
- [Base Sepolia Deployment](../deployment/base-sepolia.md) — Network config, deployment steps
- [Base UI Spec](../planning/base-ui-spec.md) — UI layout, data requirements, error handling

---

*Document version: 1.0 | Target: Client/UI integration | Date: Feb 2025*
