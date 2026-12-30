import React, { useEffect, useRef, useState } from 'react';
import { Search, MapPin, Loader2, RefreshCw, X } from 'lucide-react';
import { FreePlaceSuggestion, LatLngLiteral, nominatimSearchPlaces } from '../../lib/freeMaps';

export interface SelectedPlaceResult {
  address: string;
  lat: number;
  lng: number;
  placeId?: string;
}

interface PlaceAutocompleteInputProps {
  onSelect: (place: SelectedPlaceResult) => void;
  placeholder?: string;
  locationBiasCenter?: LatLngLiteral;
  className?: string;
  initialValue?: string;
}

export const PlaceAutocompleteInput: React.FC<PlaceAutocompleteInputProps> = ({
  onSelect,
  placeholder = 'Search street, area, or landmark...',
  locationBiasCenter,
  className = '',
  initialValue = '',
}) => {
  const [inputValue, setInputValue] = useState(initialValue);
  const [suggestions, setSuggestions] = useState<FreePlaceSuggestion[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isOpen, setIsOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [retryCount, setRetryCount] = useState(0);

  const containerRef = useRef<HTMLDivElement>(null);
  const lastFetchedKeyRef = useRef<string | null>(null);

  const biasLat = locationBiasCenter?.lat;
  const biasLng = locationBiasCenter?.lng;
  const trimmed = inputValue.trim();

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  useEffect(() => {
    if (trimmed.length < 2) {
      lastFetchedKeyRef.current = null;
      setSuggestions([]);
      setError(null);
      setIsLoading(false);
      return;
    }

    const requestKey = `${trimmed}::${biasLat ?? ''},${biasLng ?? ''}::${retryCount}`;
    if (lastFetchedKeyRef.current === requestKey) return;

    let cancelled = false;
    const timerId = window.setTimeout(async () => {
      if (cancelled) return;
      lastFetchedKeyRef.current = requestKey;
      setIsLoading(true);
      setError(null);
      setIsOpen(true);

      try {
        const results = await nominatimSearchPlaces(
          trimmed,
          biasLat != null && biasLng != null ? { lat: biasLat, lng: biasLng } : undefined
        );
        if (cancelled) return;
        setSuggestions(results);
        if (results.length === 0) {
          setError(null);
        }
      } catch {
        if (cancelled) return;
        setSuggestions([]);
        setError('Could not load suggestions. Tap directly on the map or use GPS.');
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    }, 350);

    return () => {
      cancelled = true;
      window.clearTimeout(timerId);
    };
  }, [trimmed, biasLat, biasLng, retryCount]);

  const handleSelectSuggestion = (place: FreePlaceSuggestion) => {
    setInputValue(place.description);
    setIsOpen(false);
    setSuggestions([]);
    lastFetchedKeyRef.current = null;
    onSelect({
      address: place.description,
      lat: place.lat,
      lng: place.lng,
      placeId: place.placeId,
    });
  };

  const handleRetry = () => {
    lastFetchedKeyRef.current = null;
    setError(null);
    setRetryCount((c) => c + 1);
  };

  return (
    <div ref={containerRef} className={`relative w-full ${className}`}>
      <div className="relative">
        <Search
          size={16}
          className="absolute left-4 top-1/2 -translate-y-1/2 text-text-muted pointer-events-none"
        />
        <input
          type="text"
          value={inputValue}
          onChange={(e) => {
            setInputValue(e.target.value);
            if (!isOpen) setIsOpen(true);
          }}
          onFocus={() => {
            if (suggestions.length > 0 || error) setIsOpen(true);
          }}
          placeholder={placeholder}
          className="w-full bg-bg-sub border border-border-subtle rounded-2xl py-3.5 pl-11 pr-10 text-xs font-bold text-text-primary focus:outline-none focus:ring-2 focus:ring-[#FFCE00]/50 transition-all placeholder:text-text-muted"
        />
        {isLoading ? (
          <Loader2
            size={16}
            className="absolute right-3.5 top-1/2 -translate-y-1/2 text-[#131313] animate-spin"
          />
        ) : inputValue ? (
          <button
            type="button"
            onClick={() => {
              setInputValue('');
              setSuggestions([]);
              setError(null);
              lastFetchedKeyRef.current = null;
            }}
            className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-text-muted hover:text-[#131313]"
          >
            <X size={14} />
          </button>
        ) : null}
      </div>

      {isOpen && (suggestions.length > 0 || error) && (
        <div className="absolute left-0 right-0 mt-2 bg-white rounded-2xl shadow-2xl border border-gray-100 overflow-hidden z-[2000] max-h-60 overflow-y-auto">
          {error ? (
            <div className="p-3.5 flex items-center justify-between gap-2 text-xs font-bold text-amber-800 bg-amber-50">
              <span>{error}</span>
              <button
                type="button"
                onClick={handleRetry}
                className="flex items-center gap-1 px-2.5 py-1 bg-amber-200/70 rounded-lg text-[10px] font-black uppercase tracking-wider shrink-0"
              >
                <RefreshCw size={12} /> Retry
              </button>
            </div>
          ) : (
            suggestions.map((place) => (
              <button
                key={place.placeId}
                type="button"
                onClick={() => handleSelectSuggestion(place)}
                className="w-full text-left px-4 py-3 flex items-start gap-3 hover:bg-gray-50 transition-colors border-b border-gray-50 last:border-b-0"
              >
                <MapPin size={16} className="text-[#131313] shrink-0 mt-0.5" />
                <div className="min-w-0">
                  <p className="text-xs font-black text-gray-900 truncate">{place.mainText}</p>
                  {place.secondaryText && (
                    <p className="text-[10px] font-semibold text-gray-500 truncate mt-0.5">
                      {place.secondaryText}
                    </p>
                  )}
                </div>
              </button>
            ))
          )}
        </div>
      )}
    </div>
  );
};

export default PlaceAutocompleteInput;
