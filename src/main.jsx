import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.jsx';
import './styles/global.css';
import { APP_VERSION, checkRemoteVersion, forceRefreshApp } from './version';

if (typeof window !== 'undefined' && window.location.search.includes('_upd=')) {
  const cleanUrl = window.location.href.replace(/([?&])_upd=\d+&?/, '$1').replace(/[?&]$/, '');
  window.history.replaceState(null, '', cleanUrl);
}

if ('serviceWorker' in navigator) {
  if (!import.meta.env.PROD) {
    // Ensure localhost / Vite dev server is never intercepted by a leftover SW cache
    (async () => {
      const hadCtrl = Boolean(navigator.serviceWorker.controller);
      const regs = await navigator.serviceWorker.getRegistrations();
      if (regs.length > 0) {
        await Promise.all(regs.map((r) => r.unregister().catch(() => {})));
        if ('caches' in window) {
          const keys = await window.caches.keys();
          await Promise.all(keys.map((k) => window.caches.delete(k)));
        }
        if (hadCtrl) window.location.reload();
      }
    })();
  } else {
    const verifyUpdateNow = (reg) => {
      reg?.update?.().catch(() => {});
      checkRemoteVersion().then((res) => {
        if (res.hasUpdate) forceRefreshApp();
      });
    };

    verifyUpdateNow(null);

    window.addEventListener('load', () => {
      const hadController = Boolean(navigator.serviceWorker.controller);
      let refreshing = false;

      const triggerReload = () => {
        if (!refreshing) {
          refreshing = true;
          window.location.reload();
        }
      };

      navigator.serviceWorker.addEventListener('controllerchange', () => {
        if (hadController) triggerReload();
      });

      navigator.serviceWorker.addEventListener('message', (event) => {
        if (event.data?.type === 'SW_UPDATED') {
          triggerReload();
        }
      });

      navigator.serviceWorker
        .register(`/sw.js?v=${APP_VERSION}`, { updateViaCache: 'none' })
        .then((reg) => {
          verifyUpdateNow(reg);
          document.addEventListener('visibilitychange', () => {
            if (!document.hidden) verifyUpdateNow(reg);
          });
          window.addEventListener('focus', () => verifyUpdateNow(reg));
          window.addEventListener('pageshow', () => verifyUpdateNow(reg));
        })
        .catch(() => {
          verifyUpdateNow(null);
        });
    });
  }
}

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>
);
