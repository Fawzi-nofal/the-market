import type { AppProps } from 'next/app';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { appWithTranslation } from 'next-i18next';
import '../styles/globals.css';

const qc = new QueryClient({ defaultOptions: { queries: { staleTime: 60000, retry: 1 } } });

function App({ Component, pageProps }: AppProps) {
  return (
    <QueryClientProvider client={qc}>
      <Component {...pageProps} />
    </QueryClientProvider>
  );
}

export default appWithTranslation(App);
