import { CapacitorConfig } from '@capacitor/cli';

const isDeliveryApp = process.env.VITE_APP_MODE === 'delivery';

const config: CapacitorConfig = {
  appId: isDeliveryApp ? 'com.zypto.delivery' : 'com.zypto.app',
  appName: isDeliveryApp ? 'Zypto Rider' : 'Zypto',
  webDir: 'dist',
  server: {
    androidScheme: 'https',
  },
  plugins: {
    FirebaseAuthentication: {
      skipNativeAuth: false,
      providers: ['google.com'],
    },
  },
};

export default config;
