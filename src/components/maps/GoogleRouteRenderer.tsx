import { useEffect, useRef } from 'react';
import { useMapsLibrary, useMap } from '@vis.gl/react-google-maps';
import { isQuotaExceededError, reportMapsQuotaExceeded } from '../../lib/mapsConfig';

type ComputeRoutesPromise = ReturnType<typeof google.maps.routes.Route.computeRoutes>;

export interface RouteComputedResult {
  path: google.maps.LatLngLiteral[];
  distanceMeters?: number;
  durationMillis?: number;
}

interface GoogleRouteRendererProps {
  origin: google.maps.LatLngLiteral;
  destination: google.maps.LatLngLiteral;
  travelMode?: google.maps.TravelModeString;
  strokeColor?: string;
  strokeWeight?: number;
  strokeOpacity?: number;
  fitBounds?: boolean;
  onRouteComputed?: (result: RouteComputedResult) => void;
  onError?: (error: Error) => void;
}

export const GoogleRouteRenderer = ({
  origin,
  destination,
  travelMode = 'DRIVING',
  strokeColor = '#E23744',
  strokeWeight = 5,
  strokeOpacity = 0.9,
  fitBounds = true,
  onRouteComputed,
  onError,
}: GoogleRouteRendererProps) => {
  const map = useMap();
  const routesLib = useMapsLibrary('routes');

  const polylinesRef = useRef<google.maps.Polyline[]>([]);
  const lastFetchedKeyRef = useRef<string | null>(null);
  const inFlightRef = useRef<{ key: string; promise: ComputeRoutesPromise } | null>(null);

  const onRouteComputedRef = useRef(onRouteComputed);
  const onErrorRef = useRef(onError);
  useEffect(() => {
    onRouteComputedRef.current = onRouteComputed;
    onErrorRef.current = onError;
  });

  const originLat = origin.lat;
  const originLng = origin.lng;
  const destLat = destination.lat;
  const destLng = destination.lng;

  useEffect(() => {
    if (!routesLib || !map) {
      polylinesRef.current.forEach((p) => p.setMap(null));
      return;
    }

    const requestKey = `${originLat.toFixed(5)},${originLng.toFixed(5)}->${destLat.toFixed(5)},${destLng.toFixed(5)}:${travelMode}`;
    if (lastFetchedKeyRef.current === requestKey) {
      polylinesRef.current.forEach((p) => {
        if (p.getMap() !== map) p.setMap(map);
      });
      return;
    }

    let cancelled = false;
    const reusesInFlight = inFlightRef.current?.key === requestKey;
    let activePromise: ComputeRoutesPromise;

    if (reusesInFlight && inFlightRef.current) {
      activePromise = inFlightRef.current.promise;
    } else {
      polylinesRef.current.forEach((p) => p.setMap(null));
      polylinesRef.current = [];
      lastFetchedKeyRef.current = null;

      const request: google.maps.routes.ComputeRoutesRequest = {
        origin: { lat: originLat, lng: originLng },
        destination: { lat: destLat, lng: destLng },
        travelMode,
        fields: ['path', 'distanceMeters', 'durationMillis', 'viewport'],
      };

      activePromise = routesLib.Route.computeRoutes(request);
      inFlightRef.current = { key: requestKey, promise: activePromise };
    }

    activePromise
      .then(({ routes }) => {
        if (cancelled) return;
        if (inFlightRef.current?.key === requestKey) {
          inFlightRef.current = null;
        }
        lastFetchedKeyRef.current = requestKey;
        if (!routes || routes.length === 0) return;

        const route = routes[0];
        const newPolylines = route.createPolylines();
        newPolylines.forEach((polyline: google.maps.Polyline) => {
          polyline.setOptions({
            strokeColor,
            strokeOpacity,
            strokeWeight,
          });
          polyline.setMap(map);
        });
        polylinesRef.current = newPolylines;

        if (fitBounds && route.viewport) {
          map.fitBounds(route.viewport, { top: 64, right: 32, bottom: 80, left: 32 });
        }

        if (onRouteComputedRef.current) {
          const pathPoints: google.maps.LatLngLiteral[] = (route.path || []).map((pt: any) => ({
            lat: typeof pt.lat === 'function' ? pt.lat() : pt.lat,
            lng: typeof pt.lng === 'function' ? pt.lng() : pt.lng,
          }));
          onRouteComputedRef.current({
            path: pathPoints,
            distanceMeters: route.distanceMeters,
            durationMillis: route.durationMillis,
          });
        }
      })
      .catch((error: unknown) => {
        if (cancelled) return;
        if (inFlightRef.current?.key === requestKey) {
          inFlightRef.current = null;
        }
        lastFetchedKeyRef.current = requestKey;
        if (isQuotaExceededError(error)) {
          reportMapsQuotaExceeded();
        }
        console.error('Route computation failed:', error);
        if (onErrorRef.current) {
          onErrorRef.current(error instanceof Error ? error : new Error(String(error)));
        }
      });

    return () => {
      cancelled = true;
    };
  }, [routesLib, map, originLat, originLng, destLat, destLng, travelMode, strokeColor, strokeWeight, strokeOpacity, fitBounds]);

  useEffect(() => {
    return () => {
      polylinesRef.current.forEach((p) => p.setMap(null));
      polylinesRef.current = [];
    };
  }, []);

  return null;
};

export default GoogleRouteRenderer;
