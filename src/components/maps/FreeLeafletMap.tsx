import React, { useEffect, useRef } from 'react';
import L from 'leaflet';
import { fetchOsrmRoute, type FreeRouteResult, type LatLngLiteral } from '../../lib/freeMaps';

export interface FreeMapMarker {
  id: string;
  lat: number;
  lng: number;
  type: 'shop' | 'customer' | 'rider' | 'pin';
  title?: string;
  heading?: number;
}

interface FreeLeafletMapProps {
  center: LatLngLiteral;
  zoom?: number;
  draggablePin?: boolean;
  onPinChange?: (coords: LatLngLiteral) => void;
  markers?: FreeMapMarker[];
  routeOrigin?: LatLngLiteral | null;
  routeDestination?: LatLngLiteral | null;
  routeColor?: string;
  fitRouteBounds?: boolean;
  onRouteComputed?: (info: { distanceText: string; durationText: string; distanceMeters: number; durationSeconds: number }) => void;
  className?: string;
  interactive?: boolean;
}

const ESRI_STREET_TILES =
  'https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}';
const OSM_FALLBACK_TILES = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';

function createMarkerIcon(type: FreeMapMarker['type'], heading = 0): L.DivIcon {
  if (type === 'shop') {
    return L.divIcon({
      className: 'zypto-free-marker',
      iconSize: [38, 38],
      iconAnchor: [19, 19],
      html: `<div style="width:38px;height:38px;border-radius:9999px;background:#131313;border:3px solid #FFCE00;box-shadow:0 6px 18px rgba(0,0,0,0.3);display:flex;align-items:center;justify-content:center;color:#FFCE00;font-weight:900;font-size:15px;">S</div>`,
    });
  }
  if (type === 'customer') {
    return L.divIcon({
      className: 'zypto-free-marker',
      iconSize: [38, 38],
      iconAnchor: [19, 19],
      html: `<div style="width:38px;height:38px;border-radius:9999px;background:#10B981;border:3px solid #FFFFFF;box-shadow:0 6px 18px rgba(16,185,129,0.4);display:flex;align-items:center;justify-content:center;color:#FFFFFF;font-weight:900;font-size:15px;">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="3"/></svg>
      </div>`,
    });
  }
  if (type === 'rider') {
    return L.divIcon({
      className: 'zypto-free-marker',
      iconSize: [44, 44],
      iconAnchor: [22, 22],
      html: `<div style="width:44px;height:44px;border-radius:9999px;background:#FFCE00;border:3px solid #131313;box-shadow:0 8px 20px rgba(0,0,0,0.32);display:flex;align-items:center;justify-content:center;color:#131313;transform:rotate(${Math.round(
        heading
      )}deg);transition:transform 250ms ease;">
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><circle cx="18.5" cy="17.5" r="3.5"/><circle cx="5.5" cy="17.5" r="3.5"/><circle cx="15" cy="5" r="1"/><path d="M12 17.5V14l-3-3 4-3 2 3h2"/></svg>
      </div>`,
    });
  }
  // Draggable delivery pin
  return L.divIcon({
    className: 'zypto-free-marker',
    iconSize: [40, 48],
    iconAnchor: [20, 44],
    html: `<div style="display:flex;flex-direction:column;align-items:center;filter:drop-shadow(0 6px 10px rgba(0,0,0,0.28));">
      <div style="width:36px;height:36px;border-radius:9999px 9999px 9999px 0;transform:rotate(-45deg);background:#FFCE00;border:3px solid #131313;display:flex;align-items:center;justify-content:center;">
        <div style="width:12px;height:12px;border-radius:9999px;background:#131313;transform:rotate(45deg);"></div>
      </div>
    </div>`,
  });
}

export const FreeLeafletMap: React.FC<FreeLeafletMapProps> = ({
  center,
  zoom = 16,
  draggablePin = false,
  onPinChange,
  markers = [],
  routeOrigin,
  routeDestination,
  routeColor = '#131313',
  fitRouteBounds = true,
  onRouteComputed,
  className = 'w-full h-full',
  interactive = true,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const pinMarkerRef = useRef<L.Marker | null>(null);
  const extraMarkersRef = useRef<Map<string, L.Marker>>(new Map());
  const routeLineRef = useRef<L.Polyline | null>(null);
  const routeOutlineRef = useRef<L.Polyline | null>(null);
  const hasFittedRouteRef = useRef(false);
  const lastRouteKeyRef = useRef('');
  const onPinChangeRef = useRef(onPinChange);
  const onRouteComputedRef = useRef(onRouteComputed);

  onPinChangeRef.current = onPinChange;
  onRouteComputedRef.current = onRouteComputed;

  // Initialize Leaflet map once
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center: [center.lat, center.lng],
      zoom,
      zoomControl: false,
      attributionControl: true,
      dragging: interactive,
      touchZoom: interactive,
      scrollWheelZoom: interactive,
      doubleClickZoom: interactive,
    });

    const primaryTiles = L.tileLayer(ESRI_STREET_TILES, {
      attribution: 'Tiles &copy; Esri',
      maxZoom: 19,
      maxNativeZoom: 18,
    }).addTo(map);

    let fallbackAdded = false;
    primaryTiles.on('tileerror', () => {
      if (!fallbackAdded && mapRef.current) {
        fallbackAdded = true;
        L.tileLayer(OSM_FALLBACK_TILES, {
          attribution: '&copy; OpenStreetMap',
          maxZoom: 19,
        }).addTo(map);
      }
    });

    if (draggablePin) {
      const pin = L.marker([center.lat, center.lng], {
        draggable: true,
        icon: createMarkerIcon('pin'),
        zIndexOffset: 500,
      }).addTo(map);

      pin.on('dragend', () => {
        const pos = pin.getLatLng();
        onPinChangeRef.current?.({ lat: pos.lat, lng: pos.lng });
      });

      map.on('click', (e: L.LeafletMouseEvent) => {
        pin.setLatLng(e.latlng);
        onPinChangeRef.current?.({ lat: e.latlng.lat, lng: e.latlng.lng });
      });

      pinMarkerRef.current = pin;
    }

    mapRef.current = map;

    // Ensure tiles size correctly inside animated bottom sheets / modals
    const t1 = window.setTimeout(() => map.invalidateSize(), 120);
    const t2 = window.setTimeout(() => map.invalidateSize(), 380);

    const resizeObserver =
      typeof ResizeObserver !== 'undefined'
        ? new ResizeObserver(() => {
            map.invalidateSize({ animate: false });
          })
        : null;
    if (resizeObserver && containerRef.current) {
      resizeObserver.observe(containerRef.current);
    }

    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      resizeObserver?.disconnect();
      extraMarkersRef.current.clear();
      pinMarkerRef.current = null;
      routeLineRef.current = null;
      routeOutlineRef.current = null;
      map.remove();
      mapRef.current = null;
    };
  }, []);

  // Sync center & draggable pin when props change
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !Number.isFinite(center.lat) || !Number.isFinite(center.lng)) return;

    if (pinMarkerRef.current) {
      const cur = pinMarkerRef.current.getLatLng();
      if (Math.abs(cur.lat - center.lat) > 0.00001 || Math.abs(cur.lng - center.lng) > 0.00001) {
        pinMarkerRef.current.setLatLng([center.lat, center.lng]);
      }
      map.setView([center.lat, center.lng], Math.max(map.getZoom(), zoom), { animate: true });
    } else if (!routeOrigin || !routeDestination) {
      map.setView([center.lat, center.lng], map.getZoom(), { animate: true });
    }
  }, [center.lat, center.lng, zoom]);

  // Sync extra markers (shop, customer, rider)
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    const activeIds = new Set<string>();
    markers.forEach((m) => {
      if (!Number.isFinite(m.lat) || !Number.isFinite(m.lng)) return;
      activeIds.add(m.id);
      const existing = extraMarkersRef.current.get(m.id);
      if (existing) {
        existing.setLatLng([m.lat, m.lng]);
        if (m.type === 'rider') {
          existing.setIcon(createMarkerIcon('rider', m.heading || 0));
        }
      } else {
        const marker = L.marker([m.lat, m.lng], {
          icon: createMarkerIcon(m.type, m.heading || 0),
          zIndexOffset: m.type === 'rider' ? 600 : m.type === 'customer' ? 400 : 300,
        }).addTo(map);
        if (m.title) {
          marker.bindTooltip(m.title, { direction: 'top', offset: [0, -18] });
        }
        extraMarkersRef.current.set(m.id, marker);
      }
    });

    extraMarkersRef.current.forEach((marker, id) => {
      if (!activeIds.has(id)) {
        map.removeLayer(marker);
        extraMarkersRef.current.delete(id);
      }
    });
  }, [markers]);

  // Draw free OSRM driving route between origin & destination
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    const clearLines = () => {
      if (routeLineRef.current) {
        map.removeLayer(routeLineRef.current);
        routeLineRef.current = null;
      }
      if (routeOutlineRef.current) {
        map.removeLayer(routeOutlineRef.current);
        routeOutlineRef.current = null;
      }
    };

    if (
      !routeOrigin ||
      !routeDestination ||
      !Number.isFinite(routeOrigin.lat) ||
      !Number.isFinite(routeOrigin.lng) ||
      !Number.isFinite(routeDestination.lat) ||
      !Number.isFinite(routeDestination.lng)
    ) {
      clearLines();
      lastRouteKeyRef.current = '';
      hasFittedRouteRef.current = false;
      return;
    }

    // Quantize to ~20m so live GPS jitter doesn't spam OSRM
    const routeKey = `${routeOrigin.lat.toFixed(4)},${routeOrigin.lng.toFixed(
      4
    )}->${routeDestination.lat.toFixed(4)},${routeDestination.lng.toFixed(4)}`;
    if (routeKey === lastRouteKeyRef.current) return;
    lastRouteKeyRef.current = routeKey;

    let cancelled = false;
    fetchOsrmRoute(routeOrigin, routeDestination).then((route: FreeRouteResult) => {
      if (cancelled || !mapRef.current) return;
      clearLines();

      const outline = L.polyline(route.path, {
        color: '#FFFFFF',
        weight: route.isFallbackStraightLine ? 5 : 8,
        opacity: 0.9,
        lineJoin: 'round',
        lineCap: 'round',
      }).addTo(mapRef.current);

      const line = L.polyline(route.path, {
        color: routeColor,
        weight: route.isFallbackStraightLine ? 3 : 5,
        opacity: 0.95,
        dashArray: route.isFallbackStraightLine ? '8 8' : undefined,
        lineJoin: 'round',
        lineCap: 'round',
      }).addTo(mapRef.current);

      routeOutlineRef.current = outline;
      routeLineRef.current = line;

      onRouteComputedRef.current?.({
        distanceText: route.distanceText,
        durationText: route.durationText,
        distanceMeters: route.distanceMeters,
        durationSeconds: route.durationSeconds,
      });

      if (fitRouteBounds && !hasFittedRouteRef.current) {
        hasFittedRouteRef.current = true;
        try {
          mapRef.current.fitBounds(line.getBounds(), { padding: [46, 46], maxZoom: 16 });
        } catch {
          // ignore invalid bounds
        }
      }
    });

    return () => {
      cancelled = true;
    };
  }, [
    routeOrigin?.lat,
    routeOrigin?.lng,
    routeDestination?.lat,
    routeDestination?.lng,
    routeColor,
    fitRouteBounds,
  ]);

  return (
    <div
      ref={containerRef}
      className={className}
      style={{ zIndex: 0, backgroundColor: '#EEF2F6' }}
    />
  );
};

export default FreeLeafletMap;
