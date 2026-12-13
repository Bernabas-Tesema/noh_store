import React, { useEffect, useState } from 'react';
import { NuhaStoreProvider } from './shared/store';
import { CustomerApp } from './apps/storefront/CustomerApp';
import { AdminApp } from './apps/admin/AdminApp';

type AppMode = 'storefront' | 'admin';

function resolveInitialAppMode(): AppMode {
  if (typeof window === 'undefined') return 'storefront';
  const params = new URLSearchParams(window.location.search);
  if (
    params.get('app') === 'admin' ||
    window.location.pathname === '/admin' ||
    window.location.pathname.startsWith('/admin/')
  ) {
    return 'admin';
  }
  return 'storefront';
}

const NuhaRootRouter: React.FC = () => {
  const [appMode, setAppMode] = useState<AppMode>(resolveInitialAppMode);

  useEffect(() => {
    const onPopState = () => {
      setAppMode(resolveInitialAppMode());
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const switchApp = (nextMode: AppMode) => {
    setAppMode(nextMode);
    if (typeof window !== 'undefined') {
      const targetUrl = nextMode === 'admin' ? '/admin' : '/';
      window.history.pushState({ appMode: nextMode }, '', targetUrl);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  return (
    <>
      {appMode === 'storefront' ? (
        <CustomerApp onSwitchToAdmin={() => switchApp('admin')} />
      ) : (
        <AdminApp onSwitchToStorefront={() => switchApp('storefront')} />
      )}
    </>
  );
};

export default function App() {
  return (
    <NuhaStoreProvider>
      <NuhaRootRouter />
    </NuhaStoreProvider>
  );
}
