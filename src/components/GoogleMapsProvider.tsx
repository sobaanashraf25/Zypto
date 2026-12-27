import React from 'react';
import { APIProvider } from '@vis.gl/react-google-maps';
import { GOOGLE_MAPS_API_KEY } from '../lib/mapsConfig';

interface GoogleMapsProviderProps {
  children: React.ReactNode;
  libraries?: string[];
}

export const GoogleMapsProvider: React.FC<GoogleMapsProviderProps> = ({
  children,
  libraries = ['marker', 'places', 'routes'],
}) => {
  if (!GOOGLE_MAPS_API_KEY) {
    return <>{children}</>;
  }

  return (
    <APIProvider
      apiKey={GOOGLE_MAPS_API_KEY}
      libraries={libraries}
      language="en"
      region="IN"
    >
      {children}
    </APIProvider>
  );
};

export default GoogleMapsProvider;
