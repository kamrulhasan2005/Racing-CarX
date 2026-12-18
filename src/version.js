export const APP_VERSION = '2.7.1';

let reloadGuard = false;

export async function forceRefreshApp() {
  if (reloadGuard) return;
  reloadGuard = true;
  try {
    if ('caches' in window) {
      const keys = await window.caches.keys();
      await Promise.all(keys.map((k) => window.caches.delete(k)));
    }
    if ('serviceWorker' in navigator) {
      const regs = await navigator.serviceWorker.getRegistrations();
      await Promise.all(regs.map((r) => r.unregister().catch(() => {})));
    }
  } catch {
    // Ignore cleanup failures
  }
  const base = window.location.href.split('#')[0].replace(/([?&])_upd=\d+/, '').replace(/[?&]$/, '');
  const sep = base.includes('?') ? '&' : '?';
  window.location.replace(`${base}${sep}_upd=${Date.now()}`);
}

export async function checkRemoteVersion() {
  try {
    const res = await fetch(`/version.json?ts=${Date.now()}`, { cache: 'no-store' });
    if (!res.ok) return { hasUpdate: false };
    const data = await res.json();
    if (data?.version && data.version !== APP_VERSION) {
      return { hasUpdate: true, remoteVersion: data.version };
    }
    return { hasUpdate: false, remoteVersion: data?.version || APP_VERSION };
  } catch {
    return { hasUpdate: false };
  }
}
