export interface LatLngLiteral {
  lat: number;
  lng: number;
}

export interface FreePlaceSuggestion {
  placeId: string;
  description: string;
  mainText: string;
  secondaryText: string;
  lat: number;
  lng: number;
}

export interface FreeRouteResult {
  path: [number, number][]; // [lat, lng] pairs for Leaflet
  distanceMeters: number;
  durationSeconds: number;
  distanceText: string;
  durationText: string;
  isFallbackStraightLine?: boolean;
}

const NOMINATIM_BASE = 'https://nominatim.openstreetmap.org';
const OSRM_BASE = 'https://router.project-osrm.org';
const FETCH_TIMEOUT_MS = 8000;

async function fetchWithTimeout(url: string, init: RequestInit = {}, timeoutMs = FETCH_TIMEOUT_MS): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, {
      ...init,
      signal: controller.signal,
      headers: {
        Accept: 'application/json',
        ...(init.headers || {}),
      },
    });
  } finally {
    clearTimeout(timer);
  }
}

export function formatDistance(meters: number): string {
  if (!Number.isFinite(meters) || meters < 0) return '';
  if (meters < 1000) return `${Math.round(meters / 10) * 10} m`;
  return `${(meters / 1000).toFixed(1)} km`;
}

export function formatDuration(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '';
  const mins = Math.max(1, Math.round(seconds / 60));
  if (mins < 60) return `${mins} min`;
  const hrs = Math.floor(mins / 60);
  const rem = mins % 60;
  return rem > 0 ? `${hrs} hr ${rem} min` : `${hrs} hr`;
}

export function haversineDistanceMeters(a: LatLngLiteral, b: LatLngLiteral): number {
  const R = 6371000;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const lat1 = toRad(a.lat);
  const lat2 = toRad(b.lat);
  const h =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
}

function formatNominatimAddress(data: any): string | null {
  if (!data) return null;
  const addr = data.address || {};
  const parts: string[] = [];

  const streetParts = [addr.house_number, addr.road || addr.pedestrian || addr.footway].filter(Boolean);
  if (streetParts.length > 0) parts.push(streetParts.join(' '));

  const locality = addr.neighbourhood || addr.suburb || addr.hamlet || addr.quarter || addr.village;
  if (locality && !parts.includes(locality)) parts.push(locality);

  const townOrCity = addr.town || addr.city || addr.county || addr.state_district;
  if (townOrCity && !parts.includes(townOrCity)) parts.push(townOrCity);

  if (addr.state && parts.length < 4) parts.push(addr.state);
  if (addr.postcode && parts.length < 5) parts.push(addr.postcode);

  const formatted = parts.filter(Boolean).join(', ');
  if (formatted.length >= 6) return formatted;
  if (typeof data.display_name === 'string' && data.display_name.trim()) {
    return data.display_name
      .split(',')
      .slice(0, 4)
      .map((s: string) => s.trim())
      .filter(Boolean)
      .join(', ');
  }
  return null;
}

export async function nominatimReverseGeocode(lat: number, lng: number): Promise<string | null> {
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  try {
    const url = `${NOMINATIM_BASE}/reverse?format=json&lat=${encodeURIComponent(
      lat.toFixed(6)
    )}&lon=${encodeURIComponent(lng.toFixed(6))}&zoom=18&addressdetails=1&accept-language=en`;
    const res = await fetchWithTimeout(url);
    if (!res.ok) return null;
    const data = await res.json();
    return formatNominatimAddress(data);
  } catch {
    return null;
  }
}

export async function nominatimSearchPlaces(
  query: string,
  biasCenter?: LatLngLiteral | null
): Promise<FreePlaceSuggestion[]> {
  const trimmed = query.trim();
  if (trimmed.length < 2) return [];

  try {
    const params = new URLSearchParams({
      format: 'json',
      addressdetails: '1',
      countrycodes: 'in',
      limit: '6',
      'accept-language': 'en',
      q: trimmed,
    });

    if (biasCenter && Number.isFinite(biasCenter.lat) && Number.isFinite(biasCenter.lng)) {
      const delta = 0.25;
      params.set(
        'viewbox',
        `${(biasCenter.lng - delta).toFixed(4)},${(biasCenter.lat + delta).toFixed(4)},${(
          biasCenter.lng + delta
        ).toFixed(4)},${(biasCenter.lat - delta).toFixed(4)}`
      );
      params.set('bounded', '0');
    }

    const res = await fetchWithTimeout(`${NOMINATIM_BASE}/search?${params.toString()}`);
    if (!res.ok) return [];
    const results = await res.json();
    if (!Array.isArray(results)) return [];

    return results
      .map((item: any): FreePlaceSuggestion | null => {
        const lat = Number(item.lat);
        const lng = Number(item.lon);
        if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
        const formatted = formatNominatimAddress(item) || String(item.display_name || trimmed);
        const parts = formatted.split(',').map((s) => s.trim()).filter(Boolean);
        const mainText = item.name?.trim() || parts[0] || trimmed;
        const secondaryText = parts.slice(parts[0] === mainText ? 1 : 0).join(', ');
        return {
          placeId: String(item.place_id || `${lat},${lng}`),
          description: formatted,
          mainText,
          secondaryText,
          lat,
          lng,
        };
      })
      .filter((x): x is FreePlaceSuggestion => x !== null);
  } catch {
    return [];
  }
}

export async function fetchOsrmRoute(
  origin: LatLngLiteral,
  destination: LatLngLiteral
): Promise<FreeRouteResult> {
  const straightMeters = haversineDistanceMeters(origin, destination);
  // Rough urban India speed fallback (~22 km/h)
  const fallbackDuration = Math.max(120, Math.round(straightMeters / (22000 / 3600)));
  const fallback: FreeRouteResult = {
    path: [
      [origin.lat, origin.lng],
      [destination.lat, destination.lng],
    ],
    distanceMeters: straightMeters,
    durationSeconds: fallbackDuration,
    distanceText: formatDistance(straightMeters),
    durationText: formatDuration(fallbackDuration),
    isFallbackStraightLine: true,
  };

  if (
    !Number.isFinite(origin.lat) ||
    !Number.isFinite(origin.lng) ||
    !Number.isFinite(destination.lat) ||
    !Number.isFinite(destination.lng) ||
    straightMeters < 10
  ) {
    return fallback;
  }

  try {
    const coords = `${origin.lng.toFixed(6)},${origin.lat.toFixed(6)};${destination.lng.toFixed(
      6
    )},${destination.lat.toFixed(6)}`;
    const url = `${OSRM_BASE}/route/v1/driving/${coords}?overview=full&geometries=geojson`;
    const res = await fetchWithTimeout(url);
    if (!res.ok) return fallback;
    const data = await res.json();
    const route = data?.routes?.[0];
    const geoCoords: [number, number][] | undefined = route?.geometry?.coordinates;
    if (!route || !Array.isArray(geoCoords) || geoCoords.length < 2) return fallback;

    const path: [number, number][] = geoCoords.map(([lng, lat]) => [lat, lng]);
    const distanceMeters = Number(route.distance) || straightMeters;
    const durationSeconds = Number(route.duration) || fallbackDuration;
    return {
      path,
      distanceMeters,
      durationSeconds,
      distanceText: formatDistance(distanceMeters),
      durationText: formatDuration(durationSeconds),
      isFallbackStraightLine: false,
    };
  } catch {
    return fallback;
  }
}
