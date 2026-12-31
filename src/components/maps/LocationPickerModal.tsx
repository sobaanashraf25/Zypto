import React, { useEffect, useState, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'motion/react';
import { MapPin, Navigation, X, Check, Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { PlaceAutocompleteInput, SelectedPlaceResult } from './PlaceAutocompleteInput';
import { FreeLeafletMap } from './FreeLeafletMap';
import { LatLngLiteral, nominatimReverseGeocode } from '../../lib/freeMaps';
import { getCurrentLocation } from '../../lib/location';
import { ZYPTO_STORE_COORDS } from '../../lib/distance';
import { useBackHandler } from '../../lib/backHandler';

interface LocationPickerModalProps {
  isOpen: boolean;
  onClose: () => void;
  title?: string;
  initialAddress?: string;
  initialCoords?: LatLngLiteral | null;
  onConfirm: (address: string, coords: LatLngLiteral) => void;
}

export const LocationPickerModal: React.FC<LocationPickerModalProps> = ({
  isOpen,
  onClose,
  title = 'Pin Delivery Location',
  initialAddress = '',
  initialCoords,
  onConfirm,
}) => {
  const [coords, setCoords] = useState<LatLngLiteral>(initialCoords || ZYPTO_STORE_COORDS);
  const [address, setAddress] = useState(initialAddress);
  const [isLocating, setIsLocating] = useState(false);
  const [isResolving, setIsResolving] = useState(false);

  useBackHandler(isOpen, () => {
    onClose();
    return true;
  });

  useEffect(() => {
    if (isOpen) {
      const next = initialCoords || ZYPTO_STORE_COORDS;
      setCoords(next);
      setAddress(initialAddress || '');
      // Lock background body scroll cleanly while modal is open
      const prevOverflow = document.body.style.overflow;
      document.body.style.overflow = 'hidden';
      return () => {
        document.body.style.overflow = prevOverflow;
      };
    }
  }, [isOpen, initialCoords?.lat, initialCoords?.lng, initialAddress]);

  const resolveAddress = useCallback(async (lat: number, lng: number) => {
    setIsResolving(true);
    const resolved = await nominatimReverseGeocode(lat, lng);
    if (resolved) {
      setAddress(resolved);
    } else {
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
    }
    setIsLocating(false);
  };

  const handlePlaceSelect = (place: SelectedPlaceResult) => {
    setCoords({ lat: place.lat, lng: place.lng });
    setAddress(place.address);
  };

  const handlePinChange = useCallback(
    (next: LatLngLiteral) => {
      setCoords(next);
      resolveAddress(next.lat, next.lng);
    },
    [resolveAddress]
  );

  if (typeof document === 'undefined') return null;

  return createPortal(
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-[9999] flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/60 backdrop-blur-sm">
          <motion.div
            initial={{ y: '100%', opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: '100%', opacity: 0 }}
            transition={{ type: 'spring', damping: 28, stiffness: 300 }}
            className="bg-white w-full max-w-md rounded-t-[2rem] sm:rounded-[2rem] overflow-hidden shadow-2xl border border-gray-100 flex flex-col max-h-[90dvh]"
          >
            {/* Header */}
            <div className="px-5 pt-5 pb-3.5 flex items-center justify-between border-b border-gray-100 shrink-0">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-10 h-10 bg-[#FFCE00]/20 text-[#131313] rounded-2xl flex items-center justify-center shrink-0">
                  <MapPin size={20} strokeWidth={2.5} />
                </div>
                <div className="min-w-0">
                  <h2 className="text-base font-black text-[#131313] uppercase tracking-tight leading-none truncate">
                    {title}
                  </h2>
                  <p className="text-[10px] font-bold text-gray-500 uppercase tracking-wider mt-1">
                    Search, tap, or drag pin on the map
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close map picker"
                className="p-2.5 bg-gray-100 rounded-xl text-gray-600 hover:bg-gray-200 transition-colors shrink-0"
              >
                <X size={18} />
              </button>
            </div>

            <div
              className="p-5 space-y-4 overflow-y-auto flex-1"
              style={{ paddingBottom: 'calc(1.25rem + env(safe-area-inset-bottom, 0px))' }}
            >
              {/* Address Bar Search */}
              <div className="space-y-1.5">
                <label className="text-[10px] font-black text-gray-500 uppercase tracking-widest px-1 block">
                  Search Address / Landmark
                </label>
                <PlaceAutocompleteInput
                  onSelect={handlePlaceSelect}
                  locationBiasCenter={coords}
                  placeholder="Type street, bazaar, landmark, or pincode..."
                />
              </div>

              {/* Crisp Interactive Leaflet Map (Street + Satellite) */}
              <div className="relative w-full h-72 rounded-3xl overflow-hidden border-2 border-gray-200 bg-gray-100 shadow-inner">
                <FreeLeafletMap
                  center={coords}
                  zoom={17}
                  draggablePin={true}
                  onPinChange={handlePinChange}
                  className="w-full h-full"
                />

                {/* Tap-hint badge */}
                <div className="absolute top-3 left-3 z-[400] bg-[#131313]/85 text-white px-2.5 py-1 rounded-full text-[9px] font-black uppercase tracking-wider pointer-events-none">
                  Tap or drag pin
                </div>

                {/* Floating GPS button */}
                <button
                  type="button"
                  onClick={handleUseCurrentLocation}
                  disabled={isLocating}
                  className="absolute bottom-3 right-3 z-[450] bg-[#FFCE00] text-[#131313] shadow-xl border border-[#131313]/15 px-3.5 py-2.5 rounded-2xl flex items-center gap-2 text-[10px] font-black uppercase tracking-widest active:scale-95 transition-all disabled:opacity-60"
                >
                  {isLocating ? (
                    <Loader2 size={14} className="animate-spin text-[#131313]" />
                  ) : (
                    <Navigation size={14} className="text-[#131313]" />
                  )}
                  {isLocating ? 'Locating...' : 'Use GPS'}
                </button>
              </div>

              {/* Coordinates chip & address input */}
              <div className="space-y-2">
                <div className="flex items-center justify-between px-1">
                  <label className="text-[10px] font-black text-gray-500 uppercase tracking-widest">
                    Selected Address
                  </label>
                  <span className="text-[10px] font-mono font-bold text-gray-400">
                    {coords.lat.toFixed(5)}, {coords.lng.toFixed(5)}
                  </span>
                </div>
                <div className="relative">
                  <textarea
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    placeholder="House/Flat no., street, landmark..."
                    rows={2}
                    className="w-full bg-gray-50 border border-gray-200 rounded-2xl p-3.5 text-xs font-bold text-[#131313] focus:outline-none focus:ring-2 focus:ring-[#FFCE00]/60 resize-none"
                  />
                  {isResolving && (
                    <div className="absolute right-3 bottom-3 flex items-center gap-1.5 text-[9px] font-black text-[#131313] uppercase bg-[#FFCE00]/90 px-2 py-1 rounded-lg">
                      <Loader2 size={10} className="animate-spin" /> Finding...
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
                className="w-full bg-[#FFCE00] hover:bg-[#F2C200] text-[#131313] py-4 rounded-2xl font-black uppercase tracking-widest text-xs shadow-lg flex items-center justify-center gap-2 active:scale-[0.98] transition-all"
              >
                <Check size={16} strokeWidth={3} />
                Confirm Pin & Address
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body
  );
};

export default LocationPickerModal;
