import { useState, useMemo } from 'react';
import { Card } from '../ui/Card';
import { useAccount, useChainId } from 'wagmi';
import {
  useAtokenMint,
  useAtokenBalance,
  useAtokenSymbol,
  useAtokenDecimals,
} from '../contracts/atoken';
import { atokenAddresses } from '../contracts/addresses';
import { getChainConfig, isFaucetEnabled, unsupportedNetworkMessage } from '../config/chains';
import { formatUnits, parseUnits } from 'viem';

function tryParseAmount(value: string, decimals: number): bigint | null {
  if (!value || value === '.') return null;
  try {
    return parseUnits(value, decimals);
  } catch {
    return null;
  }
}

export function GasStationPage() {
  const chainId = useChainId();
  const config = getChainConfig(chainId);
  const { address } = useAccount();
  const atokens = atokenAddresses(chainId);
  const entries = useMemo(() => Object.entries(atokens), [atokens]);
  const [selectedKey, setSelectedKey] = useState<string | null>(() => entries[0]?.[0] ?? null);
  const effectiveKey = selectedKey && atokens[selectedKey] ? selectedKey : entries[0]?.[0] ?? null;
  const selectedAddr = effectiveKey ? (atokens[effectiveKey] as `0x${string}` | undefined) : undefined;

  const { mint, isPending, isConfirming, isSuccess, error } = useAtokenMint(selectedAddr);
  const { data: balance } = useAtokenBalance(address, selectedAddr);
  const { data: symbol } = useAtokenSymbol(selectedAddr);
  const { data: decimals } = useAtokenDecimals(selectedAddr);

  const [amount, setAmount] = useState('');
  const [recipient, setRecipient] = useState('');

  const decimalsNum =
    typeof decimals === 'number'
      ? decimals
      : typeof decimals === 'bigint'
        ? Number(decimals)
        : 18;
  const parsedAmount = tryParseAmount(amount, decimalsNum);
  const recipientAddr = (recipient?.trim() || address) as `0x${string}` | undefined;
  const isValidRecipient =
    recipientAddr &&
    recipientAddr.startsWith('0x') &&
    recipientAddr.length === 42;
  const canMint =
    selectedAddr &&
    parsedAmount != null &&
    parsedAmount > 0n &&
    isValidRecipient &&
    !isPending &&
    !isConfirming;

  const handleMint = () => {
    if (!canMint || !recipientAddr) return;
    mint(recipientAddr, parsedAmount!);
    setAmount('');
  };

  if (!config) {
    return (
      <div className="text-white/70">{unsupportedNetworkMessage()}</div>
    );
  }

  if (!isFaucetEnabled(chainId)) {
    return (
      <Card title="Gas Station">
        <p className="text-white/80">
          Gas Station (test token faucet) is not available on this network. Use a testnet such as Base
          Sepolia to mint ATokens.
        </p>
      </Card>
    );
  }

  if (entries.length === 0) {
    return (
      <Card title="Gas Station">
        <p className="text-white/80 mb-4">
          Mint ATokens for testnet gas. Configure one or more AToken contract addresses:
        </p>
        <ul className="text-sm text-white/60 list-disc list-inside space-y-1">
          <li>Set <code className="bg-white/10 px-1 rounded">VITE_ATOKEN_ADDRESS_SEPOLIA</code> in <code className="bg-white/10 px-1 rounded">.env</code> for a single token, or</li>
          <li>Add <code className="bg-white/10 px-1 rounded">atokens</code> to <code className="bg-white/10 px-1 rounded">baseSepoliaConfig.contracts</code> in <code className="bg-white/10 px-1 rounded">src/config/chains.ts</code>, e.g. <code className="bg-white/10 px-1 rounded">{`{ gas: "0x...", usdc: "0x..." }`}</code>.</li>
        </ul>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold">Gas Station</h1>
        <p className="text-white/70 text-sm mt-1">
          Mint tokens to your wallet for testnet.
        </p>
      </div>

      {entries.length > 1 && (
        <div>
          <label className="block text-xs text-white/60 mb-1">Token</label>
          <select
            value={effectiveKey ?? ''}
            onChange={(e) => setSelectedKey(e.target.value || null)}
            className="w-full bg-black/30 border border-white/10 rounded-xl px-3 py-2 text-sm outline-none focus:border-white/30"
          >
            {entries.map(([key]) => (
              <option key={key} value={key}>
                {key}
              </option>
            ))}
          </select>
        </div>
      )}

      <Card title="Mint" right={symbol != null ? <span className="text-white/60 text-sm">{String(symbol)}</span> : null}>
        <div className="space-y-4">
          <div>
            <label className="block text-xs text-white/60 mb-1">Recipient</label>
            <input
              type="text"
              placeholder={address ?? '0x...'}
              value={recipient}
              onChange={(e) => setRecipient(e.target.value)}
              className="w-full bg-black/30 border border-white/10 rounded-xl px-3 py-2 text-sm font-mono outline-none focus:border-white/30"
            />
          </div>
          <div>
            <label className="block text-xs text-white/60 mb-1">Amount</label>
            <input
              type="text"
              inputMode="decimal"
              placeholder="0"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              className="w-full bg-black/30 border border-white/10 rounded-xl px-3 py-2 text-sm font-mono outline-none focus:border-white/30"
            />
          </div>
          {error && (
            <p className="text-red-400 text-sm">{error.message}</p>
          )}
          {isSuccess && (
            <p className="text-emerald-400 text-sm">Mint successful.</p>
          )}
          <button
            type="button"
            onClick={handleMint}
            disabled={!canMint}
            className="w-full py-2.5 rounded-xl bg-white/10 hover:bg-white/20 disabled:opacity-50 disabled:cursor-not-allowed font-medium transition"
          >
            {isPending || isConfirming ? 'Confirming…' : 'Mint'}
          </button>
        </div>
      </Card>

      {address && selectedAddr && (
        <Card title={entries.length > 1 ? `Your balance (${effectiveKey})` : 'Your balance'}>
          <p className="text-white/90 font-mono">
            {balance != null
              ? `${formatUnits(balance as bigint, decimalsNum)} ${symbol != null ? String(symbol) : ''}`.trim()
              : '—'}
          </p>
        </Card>
      )}
    </div>
  );
}
