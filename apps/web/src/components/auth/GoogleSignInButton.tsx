import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';

interface GoogleIdApi {
  initialize(config: {
    client_id: string;
    callback: (response: { credential: string }) => void;
  }): void;
  renderButton(element: HTMLElement, options: Record<string, string>): void;
}

declare global {
  interface Window {
    google?: { accounts: { id: GoogleIdApi } };
  }
}

const SCRIPT_SRC = 'https://accounts.google.com/gsi/client';
let scriptPromise: Promise<void> | null = null;

function loadGoogleScript(): Promise<void> {
  scriptPromise ??= new Promise<void>((resolve, reject) => {
    const script = document.createElement('script');
    script.src = SCRIPT_SRC;
    script.async = true;
    script.onload = () => resolve();
    script.onerror = () => {
      scriptPromise = null;
      reject(new Error('Could not load Google sign-in'));
    };
    document.head.appendChild(script);
  });
  return scriptPromise;
}

const clientId = import.meta.env.VITE_GOOGLE_CLIENT_ID ?? '';
// The placeholder from .env.example counts as "not configured yet".
const isConfigured = clientId !== '' && !clientId.startsWith('your-');

interface GoogleSignInButtonProps {
  onCredential: (credential: string) => void;
}

export function GoogleSignInButton({ onCredential }: GoogleSignInButtonProps) {
  const { t, i18n } = useTranslation();
  const container = useRef<HTMLDivElement>(null);
  const latestCallback = useRef(onCredential);
  const [loadFailed, setLoadFailed] = useState(false);

  useEffect(() => {
    latestCallback.current = onCredential;
  }, [onCredential]);

  useEffect(() => {
    if (!isConfigured) return;
    let cancelled = false;

    loadGoogleScript()
      .then(() => {
        const api = window.google?.accounts.id;
        if (cancelled || !api || !container.current) return;
        api.initialize({
          client_id: clientId,
          callback: (response) => latestCallback.current(response.credential),
        });
        api.renderButton(container.current, {
          theme: 'outline',
          size: 'large',
          shape: 'rectangular',
          text: 'signin_with',
          locale: i18n.resolvedLanguage ?? 'en',
        });
      })
      .catch(() => setLoadFailed(true));

    return () => {
      cancelled = true;
    };
  }, [i18n.resolvedLanguage]);

  if (!isConfigured) {
    return (
      <p className="rounded-md bg-surface p-4 text-muted-foreground">
        {t('auth.staff.notConfigured')}
      </p>
    );
  }
  if (loadFailed) {
    return (
      <p role="alert" className="text-danger">
        {t('common.tryAgain')}
      </p>
    );
  }
  return <div ref={container} />;
}
