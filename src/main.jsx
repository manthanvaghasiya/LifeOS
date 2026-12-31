import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App.jsx';
import './index.css';

// Auto-recover cleanly when a new Vercel deploy invalidates old lazy chunk hashes
const RELOAD_GUARD_KEY = 'lifeos_chunk_reload_at';
const tryOneTimeReload = () => {
  try {
    const last = Number(sessionStorage.getItem(RELOAD_GUARD_KEY) || 0);
    if (Date.now() - last < 10_000) return;
    sessionStorage.setItem(RELOAD_GUARD_KEY, String(Date.now()));
    window.location.reload();
  } catch {
    // Ignore storage errors in restricted webviews
  }
};

window.addEventListener('vite:preloadError', (event) => {
  event.preventDefault();
  tryOneTimeReload();
});

window.addEventListener('unhandledrejection', (event) => {
  const msg = String(event?.reason?.message || event?.reason || '');
  if (/Failed to fetch dynamically imported module|Importing a module script failed|Expected a JavaScript-or-Wasm module script/i.test(msg)) {
    tryOneTimeReload();
  }
});

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
