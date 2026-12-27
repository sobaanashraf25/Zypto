export const GOOGLE_MAPS_API_KEY: string =
  (import.meta as any).env?.VITE_GOOGLE_MAPS_API_KEY || '';

// Mandatory internal usage attribution ID for AI Studio Google Maps apps
export const GMP_ATTRIBUTION_IDS: string[] = ['gmp_mcp_codeassist_v1_aistudio'];

export const GOOGLE_MAPS_MAP_ID = 'DEMO_MAP_ID';

export function isQuotaExceededError(err: unknown): boolean {
  if (!err) return false;
  const text =
    err instanceof Error
      ? `${err.name} ${err.message}`
      : typeof err === 'object'
      ? JSON.stringify(err)
      : String(err);
  return (
    text.includes('OVER_QUERY_LIMIT') ||
    text.includes('OverQuotaMapError') ||
    text.includes('QuotaExceededError') ||
    text.includes('RESOURCE_EXHAUSTED') ||
    text.includes('429')
  );
}

export function reportMapsQuotaExceeded(): void {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
  }
}

export async function reverseGeocodeCoords(
  lat: number,
  lng: number,
  apiBaseUrl = ''
): Promise<{ address: string | null; quotaExceeded?: boolean }> {
  try {
    const res = await fetch(
      `${apiBaseUrl}/api/maps/reverse-geocode?lat=${encodeURIComponent(lat)}&lng=${encodeURIComponent(lng)}`
    );
    if (res.status === 429) {
      reportMapsQuotaExceeded();
      return { address: null, quotaExceeded: true };
    }
    const data = await res.json().catch(() => null);
    if (data?.quotaExceeded || data?.error?.status === 'RESOURCE_EXHAUSTED') {
      reportMapsQuotaExceeded();
      return { address: null, quotaExceeded: true };
    }
    if (res.ok && data?.success && data?.address) {
      return { address: data.address };
    }
    return { address: null };
  } catch (err) {
    if (isQuotaExceededError(err)) {
      reportMapsQuotaExceeded();
      return { address: null, quotaExceeded: true };
    }
    return { address: null };
  }
}
