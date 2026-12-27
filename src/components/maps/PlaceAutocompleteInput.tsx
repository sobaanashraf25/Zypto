import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useMapsLibrary } from '@vis.gl/react-google-maps';
import { Search, MapPin, Loader2, RefreshCw, X } from 'lucide-react';
import { isQuotaExceededError, reportMapsQuotaExceeded } from '../../lib/mapsConfig';

export interface SelectedPlaceResult {
  address: string;
  lat: number;
  lng: number;
  placeId?: string;
}

interface PlaceAutocompleteInputProps {
  onSelect: (place: SelectedPlaceResult) => void;
  placeholder?: string;
  locationBiasCenter?: google.maps.LatLngLiteral;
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
  const placesLib = useMapsLibrary('places');

  const [inputValue, setInputValue] = useState(initialValue);
  const [suggestions, setSuggestions] = useState<google.maps.places.AutocompleteSuggestion[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isOpen, setIsOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [retryCount, setRetryCount] = useState(0);

  const sessionTokenRef = useRef<google.maps.places.AutocompleteSessionToken | null>(null);
  const lastFetchedKeyRef = useRef<string | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);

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
    if (!placesLib) return;

    if (trimmed.length < 2) {
      lastFetchedKeyRef.current = null;
      setSuggestions((prev) => (prev.length > 0 ? [] : prev));
      setError(null);
      setIsLoading(false);
      return;
    }

    const requestKey = `${trimmed}::${biasLat ?? ''},${biasLng ?? ''}::${retryCount}`;
    if (lastFetchedKeyRef.current === requestKey) return;

    let cancelled = false;
    let completed = false;

    const timerId = window.setTimeout(() => {
      if (cancelled) return;
      lastFetchedKeyRef.current = requestKey;

      const { AutocompleteSessionToken, AutocompleteSuggestion } = placesLib;
      if (!sessionTokenRef.current) {
        sessionTokenRef.current = new AutocompleteSessionToken();
      }

      const request: google.maps.places.AutocompleteRequest = {
        input: trimmed,
        sessionToken: sessionTokenRef.current,
        includedRegionCodes: ['in'],
        ...(biasLat != null && biasLng != null
          ? {
              locationBias: {
                center: { lat: biasLat, lng: biasLng },
                radius: 25000,
              },
            }
          : {}),
      };

      setIsLoading(true);
      setError(null);
      setIsOpen(true);

      AutocompleteSuggestion.fetchAutocompleteSuggestions(request)
        .then((res) => {
          if (cancelled) return;
          completed = true;
          setSuggestions(res?.suggestions || []);
          setIsLoading(false);
        })
        .catch((err: unknown) => {
          if (cancelled) return;
          completed = true;
          setSuggestions([]);
          setIsLoading(false);
          if (isQuotaExceededError(err)) {
            reportMapsQuotaExceeded();
            setError('Search quota reached. You can still tap directly on the map.');
          } else {
            setError('Could not load suggestions. Tap to retry or drop a pin on the map.');
          }
          console.error('Autocomplete request failed:', err);
        });
    }, 300);

    return () => {
      cancelled = true;
      window.clearTimeout(timerId);
      if (!completed) {
        if (lastFetchedKeyRef.current === requestKey) {
          lastFetchedKeyRef.current = null;
        }
        setIsLoading(false);
      }
    };
  }, [placesLib, trimmed, biasLat, biasLng, retryCount]);

  const handleSelectSuggestion = useCallback(
    async (suggestion: google.maps.places.AutocompleteSuggestion) => {
      const prediction = suggestion.placePrediction;
      if (!prediction) return;

      try {
        setIsLoading(true);
        const place = prediction.toPlace();
        await place.fetchFields({
          fields: ['displayName', 'formattedAddress', 'location'],
        });

        const loc = place.location;
        if (loc) {
          const lat = typeof loc.lat === 'function' ? loc.lat() : (loc as any).lat;
          const lng = typeof loc.lng === 'function' ? loc.lng() : (loc as any).lng;
          const formatted =
            place.formattedAddress ||
            prediction.text?.toString() ||
            place.displayName ||
            'Selected location';

          setInputValue(formatted);
          setIsOpen(false);
          setSuggestions([]);
          sessionTokenRef.current = null;
          lastFetchedKeyRef.current = null;

          onSelect({
            address: formatted,
            lat,
            lng,
            placeId: prediction.placeId,
          });
        }
      } catch (err) {
        if (isQuotaExceededError(err)) {
          reportMapsQuotaExceeded();
        }
        console.error('Place fetchFields failed:', err);
        setError('Unable to load place coordinates.');
      } finally {
        setIsLoading(false);
      }
    },
    [onSelect]
  );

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
          className="w-full bg-bg-sub border border-border-subtle rounded-2xl py-3.5 pl-11 pr-10 text-xs font-bold text-text-primary focus:outline-none focus:ring-2 focus:ring-primary/30 transition-all placeholder:text-text-muted"
        />
        {isLoading ? (
          <Loader2
            size={16}
            className="absolute right-3.5 top-1/2 -translate-y-1/2 text-primary animate-spin"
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
            className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-text-muted hover:text-primary"
          >
            <X size={14} />
          </button>
        ) : null}
      </div>

      {isOpen && (suggestions.length > 0 || error) && (
        <div className="absolute left-0 right-0 mt-2 bg-white rounded-2xl shadow-2xl border border-gray-100 overflow-hidden z-[60] max-h-60 overflow-y-auto">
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
            suggestions.map((suggestion, idx) => {
              const pred = suggestion.placePrediction;
              if (!pred) return null;
              const mainText = pred.mainText?.toString() || pred.text?.toString() || '';
              const secondaryText = pred.secondaryText?.toString() || '';
              return (
                <button
                  key={pred.placeId || idx}
                  type="button"
                  onClick={() => handleSelectSuggestion(suggestion)}
                  className="w-full text-left px-4 py-3 flex items-start gap-3 hover:bg-gray-50 transition-colors border-b border-gray-50 last:border-b-0"
                >
                  <MapPin size={16} className="text-primary shrink-0 mt-0.5" />
                  <div className="min-w-0">
                    <p className="text-xs font-black text-gray-900 truncate">{mainText}</p>
                    {secondaryText && (
                      <p className="text-[10px] font-semibold text-gray-500 truncate mt-0.5">
                        {secondaryText}
                      </p>
                    )}
                  </div>
                </button>
              );
            })
          )}
        </div>
      )}
    </div>
  );
};

export default PlaceAutocompleteInput;
