import React, { useEffect, useState, useCallback } from 'react';
import { Map as GoogleMap, AdvancedMarker, Pin, useMap } from '@vis.gl/react-google-maps';
import { motion, AnimatePresence } from 'motion/react';
import { MapPin, Navigation, X, Check, Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { GoogleMapsProvider } from '../GoogleMapsProvider';
import { PlaceAutocompleteInput, SelectedPlaceResult } from './PlaceAutocompleteInput';
import {
  GMP_ATTRIBUTION_IDS,
  GOOGLE_MAPS_API_KEY,
  GOOGLE_MAPS_MAP_ID,
  reverseGeocodeCoords,
} from '../../lib/mapsConfig';
import { getCurrentLocation } from '../../lib/location';
import { ZYPTO_STORE_COORDS } from '../../lib/distance';
import { getApiBaseUrl } from '../../config';

interface MapRecentererProps {
  center: google.maps.LatLngLiteral;
}

const MapRecenterer: React.FC<MapRecentererProps> = ({ center }) => {
  const map = useMap();
  const lat = center.lat;
  const lng = center.lng;

  useEffect(() => {
    if (map) {
      map.panTo({ lat, lng });
    }
  }, [map, lat, lng]);

  return null;
};

interface LocationPickerModalProps {
  isOpen: boolean;
  onClose: () => void;
  title?: string;
  initialAddress?: string;
  initialCoords?: google.maps.LatLngLiteral | null;
  onConfirm: (address: string, coords: google.maps.LatLngLiteral) => void;
}

export const LocationPickerModal: React.FC<LocationPickerModalProps> = ({
  isOpen,
  onClose,
  title = 'Pick Location',
  initialAddress = '',
  initialCoords,
  onConfirm,
}) => {
  const [coords, setCoords] = useState<google.maps.LatLngLiteral>(
    initialCoords || ZYPTO_STORE_COORDS
  );
  const [address, setAddress] = useState(initialAddress);
  const [isLocating, setIsLocating] = useState(false);
  const [isResolving, setIsResolving] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setCoords(initialCoords || ZYPTO_STORE_COORDS);
      setAddress(initialAddress || '');
    }
  }, [isOpen, initialCoords?.lat, initialCoords?.lng, initialAddress]);

  const resolveAddress = useCallback(async (lat: number, lng: number) => {
    setIsResolving(true);
    const result = await reverseGeocodeCoords(lat, lng, getApiBaseUrl());
    if (result.address) {
      setAddress(result.address);
    } else if (!result.quotaExceeded) {
      setAddress(`Pin at ${lat.toFixed(5)}, ${lng.toFixed(5)}`);
    }
    setIsResolving(false);
  }, []);

  const handleUseCurrentLocation = async () => {
    setIsLocating(true);
    const pos = await getCurrentLocation();
    if (pos) {
      const next = { lat: pos.lat, lng: pos.lng };
      setCoords(next);
      await resolveAddress(next.lat, next.lng);
      toast.success('GPS location locked!');
    } else {
      toast.error('Unable to access GPS. Please allow location permission or tap on the map.');
    }
    setIsLocating(false);
  };

  const handlePlaceSelect = (place: SelectedPlaceResult) => {
    setCoords({ lat: place.lat, lng: place.lng });
    setAddress(place.address);
  };

  const handleMapClick = (ev: any) => {
    const latLng = ev?.detail?.latLng;
    if (!latLng) return;
    const next = { lat: latLng.lat, lng: latLng.lng };
    setCoords(next);
    resolveAddress(next.lat, next.lng);
  };

  const handleMarkerDragEnd = (ev: any) => {
    const latLng = ev?.latLng;
    if (!latLng) return;
    const lat = typeof latLng.lat === 'function' ? latLng.lat() : latLng.lat;
    const lng = typeof latLng.lng === 'function' ? latLng.lng() : latLng.lng;
    setCoords({ lat, lng });
    resolveAddress(lat, lng);
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-[1200] flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/60 backdrop-blur-sm">
          <motion.div
            initial={{ y: '100%', opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: '100%', opacity: 0 }}
            transition={{ type: 'spring', damping: 26, stiffness: 280 }}
            className="bg-bg-card w-full max-w-md rounded-t-[2.5rem] sm:rounded-[2.5rem] overflow-hidden shadow-2xl border border-border-subtle flex flex-col max-h-[92vh]"
          >
            {/* Header */}
            <div className="px-6 pt-6 pb-4 flex items-center justify-between border-b border-border-subtle">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 bg-primary/10 text-primary rounded-2xl flex items-center justify-center">
                  <MapPin size={20} />
                </div>
                <div>
                  <h2 className="text-lg font-black text-text-primary uppercase tracking-tight italic leading-none">
                    {title}
                  </h2>
                  <p className="text-[9px] font-bold text-text-muted uppercase tracking-widest mt-1">
                    Search or drag pin on Google Maps
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="p-2.5 bg-bg-sub rounded-xl text-text-muted hover:text-primary transition-colors"
              >
                <X size={18} />
              </button>
            </div>

            <GoogleMapsProvider>
              <div className="p-5 space-y-4 overflow-y-auto flex-1">
                {/* Search Autocomplete */}
                {GOOGLE_MAPS_API_KEY && (
                  <PlaceAutocompleteInput
                    onSelect={handlePlaceSelect}
                    locationBiasCenter={coords}
                    placeholder="Search area, street, or landmark..."
                  />
                )}

                {/* Map Surface */}
                <div className="relative w-full h-64 rounded-3xl overflow-hidden border-2 border-border-subtle bg-gray-100">
                  {GOOGLE_MAPS_API_KEY ? (
                    <GoogleMap
                      mapId={GOOGLE_MAPS_MAP_ID}
                      defaultCenter={coords}
                      defaultZoom={16}
                      gestureHandling="greedy"
                      disableDefaultUI={true}
                      zoomControl={true}
                      onClick={handleMapClick}
                      internalUsageAttributionIds={GMP_ATTRIBUTION_IDS}
                      style={{ width: '100%', height: '100%' }}
                    >
                      <MapRecenterer center={coords} />
                      <AdvancedMarker
                        position={coords}
                        draggable={true}
                        onDragEnd={handleMarkerDragEnd}
                        title="Drag to exact location"
                      >
                        <Pin
                          background="#E23744"
                          borderColor="#FFFFFF"
                          glyphColor="#FFFFFF"
                          scale={1.2}
                        />
                      </AdvancedMarker>
                    </GoogleMap>
                  ) : (
                    <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center text-gray-500">
                      <MapPin size={32} className="text-primary mb-2" />
                      <p className="text-xs font-bold">
                        Google Maps is not configured yet. Enter your address below or use GPS.
                      </p>
                    </div>
                  )}

                  {/* Floating GPS button */}
                  <button
                    type="button"
                    onClick={handleUseCurrentLocation}
                    disabled={isLocating}
                    className="absolute bottom-3 right-3 bg-white text-gray-900 shadow-xl border border-gray-100 px-3.5 py-2.5 rounded-2xl flex items-center gap-2 text-[10px] font-black uppercase tracking-widest active:scale-95 transition-all disabled:opacity-60"
                  >
                    {isLocating ? (
                      <Loader2 size={14} className="animate-spin text-primary" />
                    ) : (
                      <Navigation size={14} className="text-primary" />
                    )}
                    {isLocating ? 'Locating...' : 'GPS'}
                  </button>
                </div>

                {/* Coordinates chip & address input */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between px-1">
                    <label className="text-[10px] font-black text-text-muted uppercase tracking-widest">
                      Selected Address
                    </label>
                    <span className="text-[9px] font-mono font-bold text-text-muted">
                      {coords.lat.toFixed(5)}, {coords.lng.toFixed(5)}
                    </span>
                  </div>
                  <div className="relative">
                    <textarea
                      value={address}
                      onChange={(e) => setAddress(e.target.value)}
                      placeholder="House/Flat no., street, landmark..."
                      rows={2}
                      className="w-full bg-bg-sub border border-border-subtle rounded-2xl p-4 text-xs font-bold text-text-primary focus:outline-none focus:ring-2 focus:ring-primary/30 resize-none"
                    />
                    {isResolving && (
                      <div className="absolute right-3 bottom-3 flex items-center gap-1.5 text-[9px] font-black text-primary uppercase bg-white/90 px-2 py-1 rounded-lg">
                        <Loader2 size={10} className="animate-spin" /> Fetching...
                      </div>
                    )}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    const finalAddress =
                      address.trim() || `${coords.lat.toFixed(5)}, ${coords.lng.toFixed(5)}`;
                    onConfirm(finalAddress, coords);
                    onClose();
                  }}
                  className="w-full bg-primary text-white py-4 rounded-2xl font-black uppercase tracking-widest text-xs shadow-xl shadow-primary/25 flex items-center justify-center gap-2 active:scale-95 transition-all"
                >
                  <Check size={16} strokeWidth={3} />
                  Confirm Pin & Address
                </button>
              </div>
            </GoogleMapsProvider>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};

export default LocationPickerModal;
