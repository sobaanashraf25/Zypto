import { Capacitor } from '@capacitor/core';

export type AppMode = 'user' | 'delivery' | 'shop' | 'web';

const rawMode = String((import.meta as any).env.VITE_APP_MODE || 'web').toLowerCase();

export const APP_MODE: AppMode =
  rawMode === 'user' || rawMode === 'delivery' || rawMode === 'shop' ? rawMode : 'web';

export const IS_NATIVE_APP = Capacitor.isNativePlatform();

/**
 * Admin panel is strictly web-only.
 * No Android/iOS APK or dedicated user/delivery/shop build can ever access /admin.
 */
export const isAdminPanelAllowed = (): boolean => {
  return !IS_NATIVE_APP && APP_MODE === 'web';
};

export const isDeliveryPortalAllowed = (): boolean => {
  return APP_MODE === 'delivery' || APP_MODE === 'web';
};

export const isShopPortalAllowed = (): boolean => {
  return APP_MODE === 'shop' || APP_MODE === 'web';
};

export const isUserStorefrontAllowed = (): boolean => {
  return APP_MODE === 'user' || APP_MODE === 'web';
};

export const SITE_URL = 'https://zyptosherghati.netlify.app';

export const getApiBaseUrl = () => {
  // Explicitly set via env var (required for Android APK/Capacitor builds)
  if ((import.meta as any).env.VITE_API_BASE_URL) {
    return (import.meta as any).env.VITE_API_BASE_URL;
  }

  if (typeof window !== 'undefined') {
    const origin = window.location.origin;
    if (origin.includes('capacitor://') || origin.includes('ionic://') || origin === 'http://localhost') {
      return SITE_URL;
    }
    // Same-origin relative URLs avoid Safari/iPhone 3rd-party cookie issues
    return '';
  }

  return '';
};

export const getCloudFunctionsUrl = () => {
  if ((import.meta as any).env.VITE_FIREBASE_FUNCTIONS_URL) {
    return (import.meta as any).env.VITE_FIREBASE_FUNCTIONS_URL;
  }
  return getApiBaseUrl() + '/api';
};

export const getAppHostUrl = () => {
  if ((import.meta as any).env.VITE_APP_HOST_URL) {
    return (import.meta as any).env.VITE_APP_HOST_URL;
  }
  if (typeof window !== 'undefined' && window.location.origin.startsWith('http')) {
    return window.location.origin;
  }
  return SITE_URL;
};
