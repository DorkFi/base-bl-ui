import { ReactNode, useMemo } from 'react';
import { WagmiProvider, createConfig, http } from 'wagmi';
import { base, baseSepolia, hederaTestnet } from 'wagmi/chains';
import { coinbaseWallet, injected } from 'wagmi/connectors';
import { OnchainKitProvider } from '@coinbase/onchainkit';

import { env } from '../runtime/env';
import { isHederaPreferred } from '../utils/preferredChain';

export function Web3Providers({ children }: { children: ReactNode }) {
  const config = useMemo(() => {
    const preferMetaMaskFirst = isHederaPreferred();
    return createConfig({
      chains: [base, baseSepolia, hederaTestnet],
      connectors: preferMetaMaskFirst
        ? [
            injected(),
            coinbaseWallet({ appName: 'DorkFi' }),
          ]
        : [
            coinbaseWallet({ appName: 'DorkFi' }),
            injected(),
          ],
      ssr: false,
      transports: {
        [base.id]: http(env.baseRpcUrl),
        [baseSepolia.id]: http(env.baseSepoliaRpcUrl),
        [hederaTestnet.id]: http(env.hederaTestnetRpcUrl),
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
