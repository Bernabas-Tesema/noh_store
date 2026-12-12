import React, { useEffect, useState } from 'react';
import { ShieldCheck, Store } from 'lucide-react';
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
      const targetUrl = nextMode === 'admin' ? '?app=admin' : window.location.pathname || '/';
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

      {/* Subtle floating app switcher on tablet/desktop (mobile has quick access in drawer & footer) */}
      <div
        className="hidden md:flex fixed bottom-4 right-4 z-50 items-center bg-[#181412]/95 backdrop-blur-xs border border-[#3B322C] shadow-lg p-1 text-[11px] font-semibold tracking-wider uppercase"
      >
        <button
          type="button"
          onClick={() => switchApp('storefront')}
          className={`inline-flex items-center gap-1.5 px-3 py-1.5 transition-colors cursor-pointer ${
            appMode === 'storefront'
              ? 'bg-[#731014] text-white'
              : 'text-[#CFC6BB] hover:text-white'
          }`}
        >
          <Store className="w-3.5 h-3.5" />
          <span>Customer Site</span>
        </button>
        <button
          type="button"
          onClick={() => switchApp('admin')}
          className={`inline-flex items-center gap-1.5 px-3 py-1.5 transition-colors cursor-pointer ${
            appMode === 'admin'
              ? 'bg-[#731014] text-white'
              : 'text-[#CFC6BB] hover:text-white'
          }`}
        >
          <ShieldCheck className="w-3.5 h-3.5" />
          <span>Admin Console</span>
        </button>
      </div>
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
