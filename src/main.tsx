import {StrictMode} from 'react';
import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import ErrorBoundary from './components/ErrorBoundary';
import { AppProvider } from './context/AppContext';
import './index.css';
import { registerSW } from 'virtual:pwa-register';

// Register service worker only in production builds (avoids preview/dev double-fetching & stale module traps)
if ('serviceWorker' in navigator) {
  if (import.meta.env.PROD) {
    registerSW({ immediate: true });
  } else {
    navigator.serviceWorker.getRegistrations().then(async (registrations) => {
      if (registrations.length === 0) return;
      await Promise.all(registrations.map((r) => r.unregister().catch(() => false)));
      if ('caches' in window) {
        const names = await caches.keys();
        await Promise.all(names.map((name) => caches.delete(name).catch(() => false)));
      }
      try {
        if (!sessionStorage.getItem('zypto_sw_cleared')) {
          sessionStorage.setItem('zypto_sw_cleared', '1');
          window.location.reload();
        }
      } catch {}
    }).catch(() => {});
  }
}

// Global Google Maps auth/quota listener for graceful quota notifications
(window as any).gm_authFailure = () => {
  window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
};
const origConsoleError = console.error;
console.error = (...args: unknown[]) => {
  origConsoleError.apply(console, args);
  const msg = args.map((a) => String(a)).join(' ');
  if (msg.includes('OverQuotaMapError') || msg.includes('QuotaExceededError')) {
    window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
  }
};

// Seed database safely
// Removed to prevent auto-seeding

// Safety net: if a fatal error occurs before React mounts anything into #root, show it instead of a blank white screen
const showBootError = (detail: string) => {
  const rootEl = document.getElementById('root');
  if (!rootEl || rootEl.childElementCount > 0) return;
  const wrap = document.createElement('div');
  wrap.style.cssText = 'min-height:100vh;display:flex;align-items:center;justify-content:center;padding:24px;background:#F7F9FD;font-family:system-ui,-apple-system,sans-serif;';
  const card = document.createElement('div');
  card.style.cssText = 'max-width:360px;width:100%;background:#fff;border:1px solid #EBEEF2;border-radius:16px;padding:24px;text-align:center;box-shadow:0 4px 12px rgba(0,0,0,0.06);';
  const title = document.createElement('h2');
  title.textContent = 'Unable to open app';
  title.style.cssText = 'margin:0 0 8px;font-size:18px;font-weight:700;color:#1F1F1F;';
  const msg = document.createElement('p');
  msg.textContent = detail || 'Please reload the page to try again.';
  msg.style.cssText = 'margin:0 0 16px;font-size:12px;color:#5E5E5E;word-break:break-word;';
  const btn = document.createElement('button');
  btn.textContent = 'Reload';
  btn.style.cssText = 'background:#0C831F;color:#fff;border:none;border-radius:10px;padding:10px 20px;font-size:13px;font-weight:700;cursor:pointer;';
  btn.onclick = () => window.location.reload();
  card.append(title, msg, btn);
  wrap.appendChild(card);
  rootEl.appendChild(wrap);
};

window.addEventListener('error', (event) => {
  const message = event.error?.message || event.message || 'Startup error';
  if (message.includes('ResizeObserver') || message.includes('Script error')) return;
  showBootError(message);
});

window.addEventListener('unhandledrejection', (event) => {
  const reason = event.reason;
  const message = reason instanceof Error ? reason.message : String(reason || 'Startup error');
  const lower = message.toLowerCase();
  if (
    lower.includes('cancel') ||
    lower.includes('network') ||
    lower.includes('offline') ||
    lower.includes('permission')
  ) {
    event.preventDefault();
    return;
  }
  showBootError(message);
});

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ErrorBoundary>
      <AppProvider>
        <App />
      </AppProvider>
    </ErrorBoundary>
  </StrictMode>,
);
