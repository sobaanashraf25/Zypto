import { FoodItem, Shop } from '../types';
import { calculateDistance } from './distance';

export interface NearbyShop extends Shop {
  distanceKm: number | null;
}

const DEFAULT_RADIUS_KM = 8;

export function getShopDistanceKm(
  shop: Partial<Shop>,
  userLocation?: { lat: number; lng: number } | null
): number | null {
  if (
    !userLocation ||
    !shop.location ||
    typeof shop.location.lat !== 'number' ||
    typeof shop.location.lng !== 'number'
  ) {
    return null;
  }
  return calculateDistance(
    userLocation.lat,
    userLocation.lng,
    shop.location.lat,
    shop.location.lng
  );
}

export function getNearbyShops(
  shops: Shop[],
  userLocation?: { lat: number; lng: number } | null
): NearbyShop[] {
  return shops
    .filter((s) => s && s.active !== false)
    .map((s) => ({
      ...s,
      distanceKm: getShopDistanceKm(s, userLocation),
    }))
    .filter((s) => {
      if (s.distanceKm === null) return true;
      const radius = Number(s.deliveryRadius) > 0 ? Number(s.deliveryRadius) : DEFAULT_RADIUS_KM;
      return s.distanceKm <= radius;
    })
    .sort((a, b) => {
      if (a.isOpen !== b.isOpen) return a.isOpen ? -1 : 1;
      if (a.distanceKm === null && b.distanceKm === null) return 0;
      if (a.distanceKm === null) return 1;
      if (b.distanceKm === null) return -1;
      return a.distanceKm - b.distanceKm;
    });
}

export function filterItemsByNearbyShops(
  items: FoodItem[],
  nearbyShops: NearbyShop[],
  selectedShopId?: string | null
): FoodItem[] {
  if (selectedShopId) {
    return items.filter(
      (item) =>
        item.shopId === selectedShopId ||
        (Array.isArray(item.shopIds) && item.shopIds.includes(selectedShopId))
    );
  }

  // If no connected shops have been configured yet, show all available items gracefully
  if (nearbyShops.length === 0) return items;

  const nearbyIds = new Set(nearbyShops.map((s) => s.id));
  const matched = items.filter((item) => {
    const hasShopId = Boolean(item.shopId);
    const hasShopIds = Array.isArray(item.shopIds) && item.shopIds.length > 0;
    if (!hasShopId && !hasShopIds) return true; // legacy unassigned item
    if (item.shopId && nearbyIds.has(item.shopId)) return true;
    if (hasShopIds && item.shopIds!.some((id) => nearbyIds.has(id))) return true;
    return false;
  });

  // Never leave customers staring at an empty screen if shops have no coordinates/links yet
  return matched.length > 0 ? matched : items;
}

export function getItemShopLabel(item: FoodItem, shops: Shop[]): string | null {
  const shopIds = Array.isArray(item.shopIds) ? item.shopIds : [];
  if (shopIds.length > 1) {
    return `${shopIds.length} shops`;
  }
  const primaryId = item.shopId || shopIds[0];
  if (!primaryId) return null;
  const shop = shops.find((s) => s.id === primaryId);
  return shop?.name || null;
}
