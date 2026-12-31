import axios from 'axios';
import { Capacitor } from '@capacitor/core';
import { isQueueableRequest, enqueueMutation } from '../utils/offlineQueue';

// Event Name (Must match Context)
const TOAST_EVENT = 'lifeos-toast-event';
const API_OVERRIDE_KEY = 'lifeos_api_base';

// Helper to trigger toast from outside React
const triggerToast = (message, type = 'info') => {
  window.dispatchEvent(new CustomEvent(TOAST_EVENT, {
    detail: { message, type }
  }));
};

const resolveApiBaseUrl = () => {
  const envUrl = import.meta.env.VITE_API_URL;
  try {
    const saved = typeof window !== 'undefined' ? localStorage.getItem(API_OVERRIDE_KEY) : '';
    if (saved && /^https?:\/\//i.test(saved.trim())) {
      return saved.trim().replace(/\/$/, '');
    }
  } catch {
    // Ignore storage errors
  }
  if (envUrl) return envUrl;
  // Bundled Capacitor fallback runs on https://localhost; live-URL mode already shares the Vercel origin
  try {
    if (
      Capacitor.isNativePlatform() &&
      typeof window !== 'undefined' &&
      (window.location.hostname === 'localhost' || window.location.protocol === 'capacitor:')
    ) {
      return 'https://lifeos-by-manthan.vercel.app/api';
    }
  } catch {
    // Ignore
  }
  return '/api';
};

export const getConfiguredApiBase = () => resolveApiBaseUrl();

export const setCustomApiBase = (url) => {
  const clean = (url || '').trim().replace(/\/$/, '');
  if (!clean) {
    localStorage.removeItem(API_OVERRIDE_KEY);
  } else {
    localStorage.setItem(API_OVERRIDE_KEY, clean);
  }
  API.defaults.baseURL = resolveApiBaseUrl();
};

const API = axios.create({
  baseURL: resolveApiBaseUrl(),
  timeout: 60000, // 60s timeout standard (increased to handle free-tier cold starts)
});

// Use a fast-failing custom adapter path when offline so optimistic saves finish in <50ms
const makeOfflineResponse = (config, queued) => {
  const rawPayload = typeof config.data === 'string'
    ? (() => { try { return JSON.parse(config.data); } catch { return {}; } })()
    : (config.data || {});
  return {
    data: {
      ...rawPayload,
      _id: queued.tempId,
      _offlineQueued: true,
      createdAt: new Date().toISOString(),
    },
    status: 202,
    statusText: 'Accepted (Offline Queued)',
    headers: {},
    config,
    offlineQueued: true,
  };
};

API.interceptors.request.use(async (req) => {
  const token = localStorage.getItem('token');
  if (token) {
    req.headers.Authorization = `Bearer ${token}`;
  }

  // If browser knows it's offline, enqueue immediately (<50ms) instead of waiting for timeout
  if (typeof navigator !== 'undefined' && !navigator.onLine && isQueueableRequest(req)) {
    const rawData = typeof req.data === 'string'
      ? (() => { try { return JSON.parse(req.data); } catch { return null; } })()
      : req.data;
    const queued = await enqueueMutation({
      method: req.method,
      url: req.url,
      baseURL: req.baseURL || API.defaults.baseURL,
      data: rawData,
    });
    triggerToast('Saved offline — will sync automatically.', 'info');
    req.adapter = async () => makeOfflineResponse(req, queued);
  }

  return req;
});

// ✨ SMART ERROR HANDLING INTERCEPTOR
API.interceptors.response.use(
  (response) => {
    // Optional: Auto-toast on successful methods like POST/PUT/DELETE?
    // For now, let's keep success messages manual for better UX control.
    return response;
  }, 
  async (error) => {
    const originalRequest = error.config;

    // 1. NETWORK ERRORS OR TIMEOUTS (No response)
    if (!error.response) {
      // Weak mobile data drop: optimistically queue safe write mutations into IndexedDB
      if (error.code !== 'ERR_CANCELED' && originalRequest && isQueueableRequest(originalRequest)) {
        try {
          const rawData = typeof originalRequest.data === 'string'
            ? (() => { try { return JSON.parse(originalRequest.data); } catch { return null; } })()
            : originalRequest.data;
          const queued = await enqueueMutation({
            method: originalRequest.method,
            url: originalRequest.url,
            baseURL: originalRequest.baseURL || API.defaults.baseURL,
            data: rawData,
          });
          triggerToast('Weak connection — saved offline & queued to sync.', 'warning');
          return makeOfflineResponse(originalRequest, queued);
        } catch {
          // Fall through to standard unreachable error if IndexedDB fails
        }
      }
      // Only toast if it's not a canceled request
      if (error.code !== 'ERR_CANCELED') {
        triggerToast("Server unreachable. It might be waking up, please wait a moment.", 'error');
      }
      return Promise.reject(error);
    }

    // 2. SESSION EXPIRED (401)
    if (error.response.status === 401) {
      if (!originalRequest._retry) {
          // Only toast if it's the first time hitting 401
          triggerToast("Session expired. Please log in again.", 'warning');
          
          localStorage.removeItem('token');
          localStorage.removeItem('user');
          window.dispatchEvent(new Event('authChange'));
      }
    } 

    // 3. SERVER ERRORS (500)
    else if (error.response.status >= 500) {
        triggerToast("Server error. We are working on it.", 'error');
    }

    // 4. BAD REQUESTS (400) - Only if they have a specific message
    else if (error.response.status === 400 || error.response.status === 404) {
        // Use the message from the backend if available
        const serverMsg = error.response.data?.message || "Action failed.";
        triggerToast(serverMsg, 'error');
    }

    return Promise.reject(error);
  }
);

export default API;