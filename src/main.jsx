import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.jsx';
import './styles/global.css';
import { checkRemoteVersion, forceRefreshApp } from './version';

if ('serviceWorker' in navigator && import.meta.env.PROD) {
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

    const runUpdateCheck = (reg) => {
      reg?.update?.().catch(() => {});
      checkRemoteVersion().then((res) => {
        if (res.hasUpdate) forceRefreshApp();
      });
    };

    navigator.serviceWorker
      .register('/sw.js', { updateViaCache: 'none' })
      .then((reg) => {
        runUpdateCheck(reg);
        document.addEventListener('visibilitychange', () => {
          if (!document.hidden) runUpdateCheck(reg);
        });
      })
      .catch(() => {
        checkRemoteVersion().then((res) => {
          if (res.hasUpdate) forceRefreshApp();
        });
      });
  });
}

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>
);
