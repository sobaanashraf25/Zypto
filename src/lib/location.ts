import { Geolocation } from '@capacitor/geolocation';
import { Capacitor } from '@capacitor/core';
import { toast } from 'sonner';

export interface GetLocationOptions {
  silent?: boolean;
}

const formatGeoError = (err: unknown): { code: number | string; message: string } => {
  if (!err || typeof err !== 'object') {
    return { code: 'UNKNOWN', message: String(err || 'Location unavailable') };
  }
  const e = err as { code?: number | string; message?: string };
  const code = e.code ?? 'UNKNOWN';
  const fallbackMsg =
    code === 1
      ? 'Location permission denied'
      : code === 2
      ? 'Location position unavailable'
      : code === 3
      ? 'Location request timed out'
      : 'Unable to determine location';
  return {
    code,
    message: e.message && e.message.trim() ? e.message : fallbackMsg,
  };
};

const getBrowserPosition = (options: PositionOptions): Promise<GeolocationPosition> =>
  new Promise((resolve, reject) => {
    navigator.geolocation.getCurrentPosition(resolve, reject, options);
  });

export const getCurrentLocation = async (
  options: GetLocationOptions = {}
): Promise<{ lat: number; lng: number } | null> => {
  const { silent = false } = options;

  try {
    if (Capacitor.isNativePlatform()) {
      let hasPerm = await Geolocation.checkPermissions();
      if (hasPerm.location !== 'granted') {
        if (silent) return null;
        hasPerm = await Geolocation.requestPermissions();
        if (hasPerm.location !== 'granted') {
          toast.error('Location permission denied');
          return null;
        }
      }
      try {
        const position = await Geolocation.getCurrentPosition({
          enableHighAccuracy: true,
          timeout: 8000,
          maximumAge: 60000,
        });
        return { lat: position.coords.latitude, lng: position.coords.longitude };
      } catch (err) {
        if (!silent) {
          console.warn('High accuracy location failed, trying standard accuracy:', formatGeoError(err));
        }
        const posLow = await Geolocation.getCurrentPosition({
          enableHighAccuracy: false,
          timeout: 10000,
          maximumAge: 60000,
        });
        return { lat: posLow.coords.latitude, lng: posLow.coords.longitude };
      }
    }

    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      if (!silent) toast.error('Geolocation is not supported by this browser');
      return null;
    }

    try {
      const pos = await getBrowserPosition({
        enableHighAccuracy: true,
        timeout: 8000,
        maximumAge: 60000,
      });
      return { lat: pos.coords.latitude, lng: pos.coords.longitude };
    } catch (err) {
      const formatted = formatGeoError(err);
      // Do not retry if the user/browser explicitly denied permission
      if (formatted.code === 1) {
        if (!silent) {
          console.warn('Browser location denied:', formatted);
          toast.error('Location permission denied. Tap on the map to choose your address.');
        }
        return null;
      }

      try {
        const fallbackPos = await getBrowserPosition({
          enableHighAccuracy: false,
          timeout: 8000,
          maximumAge: 120000,
        });
        return { lat: fallbackPos.coords.latitude, lng: fallbackPos.coords.longitude };
      } catch (fallbackErr) {
        if (!silent) {
          console.warn('Browser location unavailable:', formatGeoError(fallbackErr));
          toast.error('Could not fetch GPS location. Please pick your address manually.');
        }
        return null;
      }
    }
  } catch (e) {
    if (!silent) {
      console.warn('Geolocation error:', formatGeoError(e));
    }
    return null;
  }
};

export const watchLocation = async (
  callback: (pos: { lat: number; lng: number }) => void
): Promise<string> => {
  if (Capacitor.isNativePlatform()) {
    let hasPerm = await Geolocation.checkPermissions();
    if (hasPerm.location !== 'granted') {
      hasPerm = await Geolocation.requestPermissions();
    }
    if (hasPerm.location === 'granted') {
      return await Geolocation.watchPosition(
        { enableHighAccuracy: true, timeout: 10000, maximumAge: 10000 },
        (position, err) => {
          if (err) console.warn('Watch location warning:', formatGeoError(err));
          if (position) callback({ lat: position.coords.latitude, lng: position.coords.longitude });
        }
      );
    }
    return '0';
  }

  if (typeof navigator === 'undefined' || !navigator.geolocation) return '0';
  const id = navigator.geolocation.watchPosition(
    (pos) => {
      callback({ lat: pos.coords.latitude, lng: pos.coords.longitude });
    },
    (err) => console.warn('Watch location warning:', formatGeoError(err)),
    { enableHighAccuracy: true, timeout: 10000, maximumAge: 15000 }
  );
  return id.toString();
};

export const clearWatch = async (id: string) => {
  if (Capacitor.isNativePlatform() && id) {
    try {
      await Geolocation.clearWatch({ id });
    } catch {
      // Ignore cleanup errors
    }
  } else if (id && id !== '0' && typeof navigator !== 'undefined' && navigator.geolocation) {
    navigator.geolocation.clearWatch(parseInt(id, 10));
  }
};
