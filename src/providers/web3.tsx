import { ReactNode, useMemo } from 'react';
import { WagmiProvider, createConfig, http } from 'wagmi';
import { defineChain } from 'viem';
import { base, baseSepolia, hederaTestnet } from 'wagmi/chains';
import { coinbaseWallet, injected, metaMask } from 'wagmi/connectors';
import { OnchainKitProvider } from '@coinbase/onchainkit';

import { monadTestnetConfig } from '../config/chains';
import { env } from '../runtime/env';
import { getPreferredChainId } from '../utils/preferredChain';

const monadTestnet = defineChain({
  id: monadTestnetConfig.chainId,
  name: monadTestnetConfig.name,
  network: 'monad-testnet',
  nativeCurrency: { symbol: 'MON', name: 'MON', decimals: 18 },
  rpcUrls: {
    default: { http: [monadTestnetConfig.rpcUrl] },
  },
  blockExplorers: {
    default: { name: 'Monadscan', url: monadTestnetConfig.blockExplorer },
  },
  testnet: true,
});

const APP_NAME = 'DorkFi';

function getDefaultOnchainKitChain() {
  const preferred = getPreferredChainId();
  if (preferred === base.id) return base;
  if (preferred === baseSepolia.id) return baseSepolia;
  if (preferred === hederaTestnet.id) return hederaTestnet;
  if (preferred === monadTestnet.id) return monadTestnet;
  return baseSepolia;
}

function buildConnectors() {
  const origin =
    typeof window !== 'undefined' ? window.location.origin : 'http://localhost:5173';

  return [
    metaMask({
      dappMetadata: {
        name: APP_NAME,
        url: origin,
      },
    }),
    injected({ shimDisconnect: true }),
    coinbaseWallet({
      appName: APP_NAME,
      preference: 'all',
    }),
  ];
}

export function Web3Providers({ children }: { children: ReactNode }) {
  const wagmiConfig = useMemo(
    () =>
      createConfig({
        chains: [base, baseSepolia, hederaTestnet, monadTestnet],
        connectors: buildConnectors(),
        ssr: false,
        transports: {
          [base.id]: http(env.baseRpcUrl),
          [baseSepolia.id]: http(env.baseSepoliaRpcUrl),
          [hederaTestnet.id]: http(env.hederaTestnetRpcUrl),
          [monadTestnet.id]: http(env.monadTestnetRpcUrl),
        },
      }),
    [],
  );

  const onchainKitChain = useMemo(() => getDefaultOnchainKitChain(), []);

  return (
    <WagmiProvider config={wagmiConfig}>
      <OnchainKitProvider
        apiKey={env.onchainKitApiKey}
        chain={onchainKitChain}
        config={{
          appearance: {
            mode: 'dark',
            name: APP_NAME,
          },
          wallet: {
            display: 'modal',
            preference: 'all',
            supportedWallets: {
              rabby: true,
              trust: true,
              frame: false,
            },
          },
        }}
      >
        {children}
      </OnchainKitProvider>
    </WagmiProvider>
  );
}
