import { Capacitor } from '@capacitor/core';

export const isUpiDraftsAvailable = () => {
  try {
    return Boolean(
      Capacitor.isNativePlatform?.() &&
      Capacitor.isPluginAvailable?.('UpiDrafts')
    );
  } catch {
    return false;
  }
};

const getPlugin = () => (isUpiDraftsAvailable() ? Capacitor.Plugins?.UpiDrafts || null : null);

export const checkUpiListenerPermission = async () => {
  const plugin = getPlugin();
  if (!plugin?.checkPermission) {
    return { available: false, granted: false };
  }
  try {
    return await plugin.checkPermission();
  } catch {
    return { available: false, granted: false };
  }
};

export const openUpiListenerSettings = async () => {
  const plugin = getPlugin();
  if (!plugin?.openPermissionSettings) return false;
  await plugin.openPermissionSettings();
  return true;
};

export const fetchPendingUpiDrafts = async () => {
  const plugin = getPlugin();
  if (!plugin?.getDrafts) return [];
  try {
    const res = await plugin.getDrafts();
    return Array.isArray(res?.drafts) ? res.drafts : [];
  } catch {
    return [];
  }
};

export const dismissUpiDraft = async (id) => {
  const plugin = getPlugin();
  if (!plugin?.dismissDraft) return false;
  try {
    await plugin.dismissDraft({ id });
    return true;
  } catch {
    return false;
  }
};

export const clearAllUpiDrafts = async () => {
  const plugin = getPlugin();
  if (!plugin?.clearDrafts) return false;
  try {
    await plugin.clearDrafts();
    return true;
  } catch {
    return false;
  }
};

export const addTestUpiDraft = async () => {
  const plugin = getPlugin();
  if (!plugin?.addTestDraft) return false;
  try {
    await plugin.addTestDraft();
    return true;
  } catch {
    return false;
  }
};
