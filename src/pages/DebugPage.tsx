import { Card } from '../ui/Card';
import { useAccount, useChainId } from 'wagmi';
import { useReadContract, useReadContracts } from 'wagmi';
import { lendingPoolAddress, oracleAddress } from '../contracts/addresses';
import { getChainConfig } from '../config/chains';
import { env } from '../runtime/env';
import lendingPoolAbi from '../contracts/abi/LendingPoolV2.json';
import type { Abi } from 'viem';
import {
  useMarketData,
  useSupplyBalance,
  useBorrowBalance,
  useMaxBorrow,
  useHealthFactorRealtime,
  useGlobalUser,
} from '../contracts/lendingPool';

const abi = lendingPoolAbi as Abi;

function DebugRow({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex gap-4 py-2 border-b border-white/5 last:border-0">
      <span className="text-white/50 w-48 shrink-0 font-mono text-sm">{label}</span>
      <span className="font-mono text-sm break-all">{value}</span>
    </div>
  );
}

function DebugSection({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="space-y-2">
      <h3 className="text-sm font-medium text-white/70">{title}</h3>
      <div className="rounded-lg bg-black/20 p-4 text-sm">{children}</div>
    </div>
  );
}

function formatBigInt(v: bigint | undefined): string {
  if (v == null) return '—';
  return String(v);
}

function MarketInfoBlock({
  market,
}: {
  market: { symbol: string; marketId: bigint | null; token: string };
}) {
  const marketId = market.marketId ?? undefined;
  const { data: marketData, isLoading } = useMarketData(marketId);

  if (market.marketId == null) {
    return (
      <div className="rounded-lg bg-black/20 p-4 border border-white/5 mb-3">
        <div className="font-medium text-white/90 mb-2">{market.symbol} (pending)</div>
        <p className="text-white/50 text-sm">No marketId — token not yet on-chain</p>
      </div>
    );
  }

  // viem returns structs as arrays by index; ABI order: token, nToken, totalScaledDeposits,
  // totalScaledBorrows, depositIndex, borrowIndex, lastUpdateTime, reserves, params, exists,
  // paused, decimals, lastPrice, maxTotalDeposits, maxTotalBorrows
  // params tuple: borrowRate, slope, reserveFactor, collateralFactorBps, liquidationThresholdBps, closeFactorBps, liquidationBonusBps
  const raw = marketData as Record<string | number, unknown> | undefined;
  const paramsRaw = raw == null ? undefined : (typeof raw[8] !== 'undefined' ? raw[8] : undefined);
  const paramsArray = Array.isArray(paramsRaw) ? paramsRaw : undefined;
  
  const md = raw == null
    ? undefined
    : (typeof raw[0] !== 'undefined'
      ? {
          token: raw[0],
          nToken: raw[1],
          depositIndex: raw[4],
          borrowIndex: raw[5],
          reserves: raw[7],
          params: paramsArray
            ? {
                borrowRate: paramsArray[0] as bigint | undefined,
                slope: paramsArray[1] as bigint | undefined,
                reserveFactor: paramsArray[2] as bigint | undefined,
                collateralFactorBps: paramsArray[3] as bigint | undefined,
                liquidationThresholdBps: paramsArray[4] as bigint | undefined,
                closeFactorBps: paramsArray[5] as bigint | undefined,
                liquidationBonusBps: paramsArray[6] as bigint | undefined,
              }
            : undefined,
          exists: raw[9],
          paused: raw[10],
          decimals: raw[11],
          lastPrice: raw[12],
          maxTotalDeposits: raw[13],
          maxTotalBorrows: raw[14],
        }
      : raw) as {
        token?: string;
        nToken?: string;
        depositIndex?: bigint;
        borrowIndex?: bigint;
        reserves?: bigint;
        params?: {
          borrowRate?: bigint;
          slope?: bigint;
          reserveFactor?: bigint;
          collateralFactorBps?: bigint;
          liquidationThresholdBps?: bigint;
          closeFactorBps?: bigint;
          liquidationBonusBps?: bigint;
        };
        exists?: boolean;
        paused?: boolean;
        decimals?: number;
        lastPrice?: bigint;
        maxTotalDeposits?: bigint;
        maxTotalBorrows?: bigint;
      } | undefined;

  return (
    <div className="rounded-lg bg-black/20 p-4 border border-white/5 mb-3">
      <div className="font-medium text-white/90 mb-2">
        {market.symbol} (marketId {String(market.marketId)})
      </div>
      {isLoading ? (
        <p className="text-white/50 text-sm">Loading…</p>
      ) : md ? (
        <div className="space-y-1 text-sm font-mono">
          <DebugRow label="token" value={md.token ?? '—'} />
          <DebugRow label="nToken" value={md.nToken ?? '—'} />
          <DebugRow label="decimals" value={md.decimals != null ? String(md.decimals) : '—'} />
          <DebugRow label="lastPrice" value={formatBigInt(md.lastPrice)} />
          <DebugRow label="maxTotalDeposits" value={formatBigInt(md.maxTotalDeposits)} />
          <DebugRow label="maxTotalBorrows" value={formatBigInt(md.maxTotalBorrows)} />
          <DebugRow label="depositIndex" value={formatBigInt(md.depositIndex)} />
          <DebugRow label="borrowIndex" value={formatBigInt(md.borrowIndex)} />
          <DebugRow label="reserves" value={formatBigInt(md.reserves)} />
          <DebugRow label="exists" value={String(md.exists ?? false)} />
          <DebugRow label="paused" value={String(md.paused ?? false)} />
          {md.params && (
            <>
              <DebugRow
                label="params.borrowRate (1e18)"
                value={formatBigInt(md.params.borrowRate)}
              />
              <DebugRow
                label="params.slope (1e18)"
                value={formatBigInt(md.params.slope)}
              />
              <DebugRow
                label="params.reserveFactor (1e18)"
                value={formatBigInt(md.params.reserveFactor)}
              />
              <DebugRow
                label="params.collateralFactorBps"
                value={formatBigInt(md.params.collateralFactorBps)}
              />
              <DebugRow
                label="params.liquidationThresholdBps"
                value={formatBigInt(md.params.liquidationThresholdBps)}
              />
              <DebugRow
                label="params.closeFactorBps"
                value={formatBigInt(md.params.closeFactorBps)}
              />
              <DebugRow
                label="params.liquidationBonusBps"
                value={formatBigInt(md.params.liquidationBonusBps)}
              />
            </>
          )}
        </div>
      ) : (
        <p className="text-white/50 text-sm">—</p>
      )}
    </div>
  );
}

function UserDataBlock({
  market,
}: {
  market: { symbol: string; marketId: bigint | null };
}) {
  const marketId = market.marketId ?? undefined;
  const { data: supplyBalance, isLoading: supplyLoading } = useSupplyBalance(marketId);
  const { data: borrowBalance, isLoading: borrowLoading } = useBorrowBalance(marketId);
  const { data: maxBorrow, isLoading: maxLoading } = useMaxBorrow(marketId);
  const isLoading = supplyLoading || borrowLoading || maxLoading;

  if (market.marketId == null) {
    return (
      <div className="rounded-lg bg-black/20 p-4 border border-white/5 mb-3">
        <div className="font-medium text-white/90 mb-2">{market.symbol} (pending)</div>
        <p className="text-white/50 text-sm">No marketId</p>
      </div>
    );
  }

  return (
    <div className="rounded-lg bg-black/20 p-4 border border-white/5 mb-3">
      <div className="font-medium text-white/90 mb-2">
        {market.symbol} (marketId {String(market.marketId)})
      </div>
      {isLoading ? (
        <p className="text-white/50 text-sm">Loading…</p>
      ) : (
        <div className="space-y-1 text-sm font-mono">
          <DebugRow label="getSupplyBalance" value={formatBigInt(supplyBalance as bigint)} />
          <DebugRow label="getBorrowBalance" value={formatBigInt(borrowBalance as bigint)} />
          <DebugRow label="getMaxBorrow" value={formatBigInt(maxBorrow as bigint)} />
        </div>
      )}
    </div>
  );
}

export function DebugPage() {
  const { isConnected } = useAccount();
  const chainId = useChainId();
  const config = getChainConfig(chainId);
  const poolAddr = lendingPoolAddress(chainId);
  const oracleAddr = oracleAddress(chainId);
  const { data: hfRaw, isLoading: hfLoading } = useHealthFactorRealtime();
  const { data: globalUser, isLoading: globalUserLoading } = useGlobalUser();

  const tokenList = config?.tokens ? Object.entries(config.tokens) : [];
  const marketIdContracts =
    poolAddr && tokenList.length > 0
      ? tokenList.map(([tokenAddr]) => ({
          address: poolAddr,
          abi,
          functionName: 'marketIdByToken' as const,
          args: [tokenAddr as `0x${string}`] as const,
        }))
      : [];

  const { data: marketIdResults, isLoading: marketsLoading } = useReadContracts({
    contracts: marketIdContracts,
    query: { enabled: marketIdContracts.length > 0 },
  });

  const { data: totalMarkets, isLoading: totalMarketsLoading } = useReadContract({
    address: poolAddr,
    abi,
    functionName: 'totalMarkets',
    query: { enabled: Boolean(poolAddr) },
  });

  const { data: paused, isLoading: pausedLoading } = useReadContract({
    address: poolAddr,
    abi,
    functionName: 'paused',
    query: { enabled: Boolean(poolAddr) },
  });

  const lendingPoolSource =
    chainId === 84532
      ? env.lendingPoolAddressSepolia
        ? 'VITE_LENDING_POOL_ADDRESS_SEPOLIA'
        : 'config (chains.ts)'
      : chainId === 296
        ? env.lendingPoolAddressHederaTestnet
          ? 'VITE_LENDING_POOL_ADDRESS_HEDERA_TESTNET'
          : 'config (chains.ts)'
        : 'N/A';
  const oracleSource =
    chainId === 84532
      ? env.oracleAddressSepolia
        ? 'VITE_LENDING_ORACLE_SEPOLIA'
        : 'config (chains.ts)'
      : chainId === 296
        ? env.oracleAddressHederaTestnet
          ? 'VITE_ORACLE_ADDRESS_HEDERA_TESTNET'
          : 'config (chains.ts)'
        : 'N/A';

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold">Debug</h1>
        <p className="text-sm text-white/60 mt-1">
          Contract addresses, chain config, and raw marketIdByToken results.
        </p>
      </div>

      <Card title="Network">
        <div className="space-y-4">
          <DebugSection title="Chain">
            <DebugRow label="chainId" value={chainId} />
            <DebugRow label="Config" value={config?.name ?? '— (unsupported)'} />
          </DebugSection>
        </div>
      </Card>

      <Card title="Contracts">
        <div className="space-y-4">
          <DebugSection title="Addresses">
            <DebugRow
              label="LendingPool"
              value={
                poolAddr ? (
                  <span>
                    {poolAddr}
                    <span className="ml-2 text-white/40 text-xs">({lendingPoolSource})</span>
                  </span>
                ) : (
                  '—'
                )
              }
            />
            <DebugRow
              label="Oracle"
              value={
                oracleAddr ? (
                  <span>
                    {oracleAddr}
                    <span className="ml-2 text-white/40 text-xs">({oracleSource})</span>
                  </span>
                ) : (
                  '—'
                )
              }
            />
          </DebugSection>
        </div>
      </Card>

      <Card title="LendingPool state">
        <div className="space-y-4">
          <DebugSection title="Contract reads">
            <DebugRow
              label="totalMarkets()"
              value={
                totalMarketsLoading
                  ? 'Loading…'
                  : totalMarkets != null
                    ? String(totalMarkets)
                    : '—'
              }
            />
            <DebugRow
              label="paused()"
              value={
                pausedLoading ? 'Loading…' : paused != null ? String(paused) : '—'
              }
            />
          </DebugSection>
        </div>
      </Card>

      <Card title="marketIdByToken (per token)">
        <div className="space-y-4">
          {!config ? (
            <p className="text-white/60">Unsupported network. Switch to Base Sepolia or Hedera Testnet.</p>
          ) : marketsLoading ? (
            <p className="text-white/60">Loading…</p>
          ) : !marketIdResults?.length ? (
            <p className="text-white/60">No tokens in config.</p>
          ) : (
            <div className="space-y-3">
              {tokenList.map(([tokenAddr, meta], i) => {
                const r = marketIdResults[i];
                const status = r?.status ?? 'pending';
                const isSuccess = status === 'success';
                const result = r?.status === 'success' ? r.result : null;
                const err = r?.status === 'failure' ? r.error : null;

                return (
                  <div
                    key={tokenAddr}
                    className="rounded-lg bg-black/20 p-4 border border-white/5"
                  >
                    <div className="font-medium text-white/90 mb-2">
                      {meta.symbol} ({tokenAddr.slice(0, 10)}…{tokenAddr.slice(-8)})
                    </div>
                    <div className="space-y-1 text-sm font-mono">
                      <div className="flex gap-4">
                        <span className="text-white/50 w-32">status</span>
                        <span
                          className={
                            isSuccess
                              ? 'text-emerald-400'
                              : err
                                ? 'text-red-400'
                                : 'text-white/60'
                          }
                        >
                          {status}
                        </span>
                      </div>
                      {isSuccess && result != null ? (
                        <div className="flex gap-4">
                          <span className="text-white/50 w-32">marketId</span>
                          <span className="text-emerald-300">{String(result)}</span>
                        </div>
                      ) : null}
                      {err ? (
                        <div className="flex gap-4">
                          <span className="text-white/50 w-32">error</span>
                          <span className="text-red-300 break-all">
                            {err.message ?? String(err)}
                          </span>
                        </div>
                      ) : null}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </Card>

      {config && (
        <>
          <Card title="Market info (markets)">
            <p className="text-sm text-white/60 mb-4">
              Raw markets(marketId) reads per configured token.
            </p>
            {!tokenList.length ? (
              <p className="text-white/50">No tokens in config.</p>
            ) : marketsLoading ? (
              <p className="text-white/50">Loading marketIds…</p>
            ) : (
              tokenList.map(([tokenAddr, meta], i) => {
                const result = marketIdResults?.[i];
                const marketId =
                  result?.status === 'success' && typeof result.result === 'bigint'
                    ? result.result
                    : null;
                const market = {
                  symbol: meta.symbol,
                  marketId,
                  token: tokenAddr,
                };
                return <MarketInfoBlock key={tokenAddr} market={market} />;
              })
            )}
          </Card>

          <Card title="User data (per market)">
            {!isConnected && (
              <p className="text-sm text-amber-400/80 mb-4">Connect wallet to view.</p>
            )}
            <p className="text-sm text-white/60 mb-4">
              getSupplyBalance, getBorrowBalance, getMaxBorrow for connected wallet.
            </p>
            {!tokenList.length ? (
              <p className="text-white/50">No tokens in config.</p>
            ) : marketsLoading ? (
              <p className="text-white/50">Loading marketIds…</p>
            ) : (
              tokenList.map(([tokenAddr, meta], i) => {
                const result = marketIdResults?.[i];
                const marketId =
                  result?.status === 'success' && typeof result.result === 'bigint'
                    ? result.result
                    : null;
                const market = {
                  symbol: meta.symbol,
                  marketId,
                  token: tokenAddr,
                };
                return <UserDataBlock key={tokenAddr} market={market} />;
              })
            )}
          </Card>

          <Card title="User global data">
            {!isConnected && (
              <p className="text-sm text-amber-400/80 mb-4">Connect wallet to view.</p>
            )}
            <p className="text-sm text-white/60 mb-4">
              getGlobalUser, getHealthFactorRealtime for connected wallet.
            </p>
            <div className="rounded-lg bg-black/20 p-4 text-sm">
              <DebugSection title="getHealthFactorRealtime">
                <DebugRow
                  label="value (1e18 = 1.0)"
                  value={
                    !isConnected
                      ? '— (connect wallet)'
                      : hfLoading
                        ? 'Loading…'
                        : formatBigInt(hfRaw as bigint)
                  }
                />
              </DebugSection>
              <div className="mt-4">
                <DebugSection title="getGlobalUser">
                  {!isConnected ? (
                    <p className="text-white/50">— (connect wallet)</p>
                  ) : globalUserLoading ? (
                    <p className="text-white/50">Loading…</p>
                  ) : globalUser ? (
                    (() => {
                      const gu = globalUser as {
                        totalCollateralValue?: bigint;
                        totalBorrowValue?: bigint;
                        lastUpdateTime?: bigint;
                      };
                      return (
                        <>
                          <DebugRow
                            label="totalCollateralValue"
                            value={formatBigInt(gu.totalCollateralValue)}
                          />
                          <DebugRow
                            label="totalBorrowValue"
                            value={formatBigInt(gu.totalBorrowValue)}
                          />
                          <DebugRow
                            label="lastUpdateTime"
                            value={formatBigInt(gu.lastUpdateTime)}
                          />
                        </>
                      );
                    })()
                  ) : (
                    <p className="text-white/50">—</p>
                  )}
                </DebugSection>
              </div>
            </div>
          </Card>
        </>
      )}

      {config && (
        <Card title="Environment">
          <div className="space-y-4">
            <DebugSection title="Env vars (resolved at build)">
              <DebugRow
                label="VITE_LENDING_POOL_ADDRESS_SEPOLIA"
                value={env.lendingPoolAddressSepolia ?? '(not set)'}
              />
              <DebugRow
                label="VITE_LENDING_POOL_ADDRESS_MAINNET"
                value={env.lendingPoolAddressMainnet ?? '(not set)'}
              />
              <DebugRow
                label="VITE_LENDING_ORACLE_SEPOLIA"
                value={env.oracleAddressSepolia ?? '(not set)'}
              />
            </DebugSection>
          </div>
        </Card>
      )}
    </div>
  );
}
