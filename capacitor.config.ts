import { CapacitorConfig } from '@capacitor/cli';

const appMode = String(process.env.VITE_APP_MODE || 'user').toLowerCase();

const appIdMap: Record<string, string> = {
  delivery: 'com.zypto.delivery',
  shop: 'com.zypto.shop',
  user: 'com.zypto.app',
};

const appNameMap: Record<string, string> = {
  delivery: 'Zypto Rider',
  shop: 'Zypto Shop',
  user: 'Zypto',
};

const config: CapacitorConfig = {
  appId: appIdMap[appMode] || 'com.zypto.app',
  appName: appNameMap[appMode] || 'Zypto',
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
