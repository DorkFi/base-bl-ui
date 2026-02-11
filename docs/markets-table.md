# Markets Table — Column Definitions

The markets table shows all configured supply/borrow markets. Column meanings:

| Column | Description |
|--------|-------------|
| **Asset** | Token symbol (USDC, cbBTC, EURC). Clickable when Active → links to market detail. |
| **Type** | "Both" = usable as collateral and borrowable. Future: supply-only or borrow-only. |
| **Supply APY** | Annual yield for suppliers. Currently not implemented (—). |
| **Borrow APY** | Annual rate for borrowers. Currently not implemented (—). |
| **Total supplied** | Sum of all deposits in the market, in USD. |
| **Total borrowed** | Sum of all borrows in the market, in USD. |
| **Liquidity** | Amount available to borrow, in USD. |
| **Status** | Active or Pending. |

---

## Asset

The underlying token for the market. From config (`chains.ts`). When **Active**, the symbol links to `/markets/:marketId` where you can supply, borrow, withdraw, and repay. When **Pending**, the symbol is shown but not clickable.

---

## Type

Currently all markets show **"Both"** — the asset can be used as both **collateral** (supply) and **borrowable** (borrow). A future design could support supply-only or borrow-only markets.

---

## Supply APY

Annual percentage yield for **suppliers**. Depositors earn a share of borrow interest; the protocol uses `depositIndex` and `reserveFactor` to compute this. The UI shows **"—"** until APY is implemented (requires `depositIndex`, `borrowIndex`, and the utilization-based rate).

---

## Borrow APY

Annual percentage rate for **borrowers**. The rate is `borrowRate + (slope × utilization)` where utilization = totalBorrows / totalDeposits. The UI shows **"—"** until APY is implemented (requires `markets(marketId).params` and utilization).

---

## Total supplied

Sum of all deposits in that market, in USD. From `getMarketTotalDeposits(marketId)` × oracle price. Reflects total capital supplied to the pool.

---

## Total borrowed

Sum of all borrows in that market, in USD. From `getMarketTotalBorrows(marketId)` × oracle price. Reflects total debt in the pool.

---

## Liquidity

Amount available to borrow, in USD. From `getAvailableLiquidity(marketId)` × oracle price. Typically total supplied minus total borrowed minus reserves. When liquidity is 0, no new borrows are possible.

---

## Status

- **Active** — Market exists on-chain (`marketIdByToken` returned a valid ID). Deposits, borrows, and actions are possible.
- **Pending** — Market is in config but not yet created on-chain, or `marketIdByToken` failed. Actions are disabled.
