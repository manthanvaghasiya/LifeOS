import { Capacitor } from '@capacitor/core';

const BIO_ANY_KEY = 'lifeos_bio_any_enabled';
const bioUserKey = (userId) => `lifeos_bio_enabled_${userId || 'default'}`;
const bioCredKey = (userId) => `lifeos_bio_cred_${userId || 'default'}`;

let activeWebAuthnController = null;

export const abortPendingBiometric = () => {
  if (activeWebAuthnController) {
    try { activeWebAuthnController.abort(); } catch { /* ignore */ }
    activeWebAuthnController = null;
  }
};

const hasNativeBiometric = () => {
  try {
    return Boolean(
      Capacitor.isNativePlatform?.() &&
      Capacitor.isPluginAvailable?.('BiometricUnlock')
    );
  } catch {
    return false;
  }
};

const getNativePlugin = () =>
  hasNativeBiometric() ? Capacitor.Plugins?.BiometricUnlock || null : null;

const bufToBase64Url = (buffer) => {
  const bytes = new Uint8Array(buffer);
  let bin = '';
  for (let i = 0; i < bytes.byteLength; i += 1) {
    bin += String.fromCharCode(bytes[i]);
  }
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
};

const base64UrlToBytes = (str) => {
  const padded = String(str || '').replace(/-/g, '+').replace(/_/g, '/');
  const bin = atob(padded.padEnd(padded.length + ((4 - (padded.length % 4)) % 4), '='));
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i += 1) bytes[i] = bin.charCodeAt(i);
  return bytes;
};

const randomChallenge = () => {
  const arr = new Uint8Array(32);
  window.crypto.getRandomValues(arr);
  return arr;
};

const isWebAuthnAvailable = async () => {
  try {
    if (
      typeof window === 'undefined' ||
      !window.isSecureContext ||
      !window.PublicKeyCredential ||
      !navigator.credentials?.create
    ) {
      return false;
    }
    return Boolean(await window.PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable());
  } catch {
    return false;
  }
};

export const checkBiometricSupport = async () => {
  const nativePlugin = getNativePlugin();
  if (nativePlugin?.checkSupport) {
    try {
      const res = await nativePlugin.checkSupport();
      return {
        available: Boolean(res?.available),
        mode: 'android_biometric',
        label: res?.label || 'Fingerprint / Biometric',
      };
    } catch {
      return { available: false, mode: 'android_biometric', label: 'Fingerprint / Biometric' };
    }
  }

  const webOk = await isWebAuthnAvailable();
  const isWindows = typeof navigator !== 'undefined' && /win/i.test(navigator.userAgent || '');
  return {
    available: webOk,
    mode: 'webauthn',
    label: isWindows ? 'Windows Hello Fingerprint' : 'Fingerprint / Biometric',
  };
};

export const isBiometricEnabled = (userId) => {
  try {
    if (userId) return localStorage.getItem(bioUserKey(userId)) === '1';
    return localStorage.getItem(BIO_ANY_KEY) === '1';
  } catch {
    return false;
  }
};

export const clearBiometricFlags = (userId) => {
  try {
    if (userId) {
      localStorage.removeItem(bioUserKey(userId));
      localStorage.removeItem(bioCredKey(userId));
    }
    localStorage.removeItem(BIO_ANY_KEY);
  } catch { /* ignore */ }
};

/**
 * Enrolls fingerprint / Windows Hello for quick local device unlock.
 * Note: Your 30-day JWT still protects all backend API requests; this unlocks the app screen instantly.
 */
export const enableBiometric = async (user) => {
  const userId = user?._id || user?.id || 'default';
  const support = await checkBiometricSupport();
  if (!support.available) {
    throw new Error('Fingerprint / Windows Hello is not available or not set up on this device.');
  }

  if (support.mode === 'android_biometric') {
    const res = await getNativePlugin().authenticate({
      title: 'Enable Face / Fingerprint Unlock',
      subtitle: 'Verify your Face or Fingerprint to unlock LifeOS instantly',
      negativeButtonText: 'Cancel',
    });
    if (!res?.authenticated) {
      throw new Error(res?.cancelled ? 'Cancelled.' : (res?.message || 'Fingerprint verification failed.'));
    }
    localStorage.setItem(bioUserKey(userId), '1');
    localStorage.setItem(BIO_ANY_KEY, '1');
    return { enabled: true, label: support.label };
  }

  // Laptop / browser WebAuthn platform authenticator (Windows Hello / Touch ID / Android Chrome)
  const userBytes = new TextEncoder().encode(String(userId));
  const credential = await navigator.credentials.create({
    publicKey: {
      challenge: randomChallenge(),
      rp: { name: 'LifeOS', id: window.location.hostname },
      user: {
        id: userBytes,
        name: user?.email || 'user@lifeos.local',
        displayName: user?.name || 'LifeOS User',
      },
      pubKeyCredParams: [
        { type: 'public-key', alg: -7 },
        { type: 'public-key', alg: -257 },
      ],
      authenticatorSelection: {
        authenticatorAttachment: 'platform',
        userVerification: 'required',
        residentKey: 'required',
      },
      hints: ['client-device'],
      timeout: 30000,
    },
  });

  if (!credential?.rawId) {
    throw new Error('Biometric setup was cancelled.');
  }

  localStorage.setItem(bioCredKey(userId), bufToBase64Url(credential.rawId));
  localStorage.setItem(bioUserKey(userId), '1');
  localStorage.setItem(BIO_ANY_KEY, '1');
  return { enabled: true, label: support.label };
};

export const disableBiometric = (user) => {
  const userId = user?._id || user?.id || 'default';
  clearBiometricFlags(userId);
};

export const promptBiometricUnlock = async (user) => {
  const userId = user?._id || user?.id || 'default';
  if (!isBiometricEnabled(userId) && !isBiometricEnabled()) {
    return { authenticated: false, message: 'Fingerprint unlock is not enabled on this device.' };
  }

  const nativePlugin = getNativePlugin();
  if (nativePlugin?.authenticate) {
    return nativePlugin.authenticate({
      title: 'Unlock LifeOS',
      subtitle: 'Use Face or Fingerprint to unlock',
      negativeButtonText: 'Use PIN',
    });
  }

  // WebAuthn platform authenticator assertion (Windows Hello / Touch ID)
  // Fast-path: explicit rpId + allowCredentials(internal) + hints:['client-device']
  // jumps straight to the laptop fingerprint sensor instead of showing QR/Bluetooth pickers.
  abortPendingBiometric();
  const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
  activeWebAuthnController = controller;

  try {
    const storedCred =
      localStorage.getItem(bioCredKey(userId)) ||
      localStorage.getItem(bioCredKey('default'));

    const publicKey = {
      challenge: randomChallenge(),
      rpId: window.location.hostname,
      userVerification: 'required',
      hints: ['client-device'],
      timeout: 30000,
    };
    if (storedCred) {
      publicKey.allowCredentials = [
        {
          id: base64UrlToBytes(storedCred),
          type: 'public-key',
          transports: ['internal'],
        },
      ];
    }

    const assertion = await navigator.credentials.get({
      publicKey,
      ...(controller ? { signal: controller.signal } : {}),
    });
    return { authenticated: Boolean(assertion) };
  } catch (err) {
    const isAbort = err?.name === 'AbortError';
    const isCancel = err?.name === 'NotAllowedError' || isAbort;
    const needsReenroll = err?.name === 'NotFoundError' || err?.name === 'InvalidStateError';
    return {
      authenticated: false,
      cancelled: isCancel,
      aborted: isAbort,
      message: needsReenroll
        ? 'Fingerprint key changed — disable & re-enable Fingerprint in Settings.'
        : isCancel
        ? 'Touch fingerprint sensor or tap Unlock.'
        : (err?.message || 'Fingerprint check failed.'),
    };
  } finally {
    if (activeWebAuthnController === controller) {
      activeWebAuthnController = null;
    }
  }
};
