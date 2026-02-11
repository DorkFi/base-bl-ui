import { ReactNode, useMemo } from 'react';
import { WagmiProvider, createConfig, http } from 'wagmi';
import { base, baseSepolia } from 'wagmi/chains';
import { coinbaseWallet, injected } from 'wagmi/connectors';
import { OnchainKitProvider } from '@coinbase/onchainkit';

import { env } from '../runtime/env';

export function Web3Providers({ children }: { children: ReactNode }) {
  const config = useMemo(() => {
    return createConfig({
      chains: [base, baseSepolia],
      connectors: [
        // Coinbase Smart Wallet / Coinbase Wallet (mobile + web)
        coinbaseWallet({ appName: 'DorkFi' }),
        // MetaMask / injected
        injected(),
      ],
      ssr: false,
      transports: {
        [base.id]: http(env.baseRpcUrl),
        [baseSepolia.id]: http(env.baseSepoliaRpcUrl),
      },
    });
  }, []);

  return (
    <WagmiProvider config={config}>
      {/* OnchainKit uses wagmi under the hood for wallet UX */}
      <OnchainKitProvider
        apiKey={undefined}
        chain={base}
        config={{
          appearance: { mode: 'dark' },
        }}
      >
        {children}
      </OnchainKitProvider>
    </WagmiProvider>
  );
}
