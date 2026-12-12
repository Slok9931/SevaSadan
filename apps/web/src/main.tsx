import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import './styles/index.css';
import i18n from './i18n';
import { App } from './App';
import { bootstrapSession } from './lib/session';
import { installValidationMessages } from './lib/validation';
import { syncThemeColor } from './lib/theme';
import { wakeServer } from './lib/wake';

const queryClient = new QueryClient({
  defaultOptions: { queries: { refetchOnWindowFocus: false } },
});

installValidationMessages(i18n.t.bind(i18n));
wakeServer();
void bootstrapSession();
syncThemeColor();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <App />
      </BrowserRouter>
    </QueryClientProvider>
  </StrictMode>,
);
