import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.nexor.wallet',
  appName: 'Nexor Wallet',
  webDir: 'dist/public',
  server: {
    // For development, point to your local dev server:
    // url: 'http://192.168.x.x:5173',
    // cleartext: true,
    androidScheme: 'https',
  },
  plugins: {
    StatusBar: {
      backgroundColor: '#0a0a0f',
      style: 'DARK',
    },
    Keyboard: {
      resize: 'body',
      resizeOnFullScreen: true,
    },
  },
  android: {
    allowMixedContent: false,
    backgroundColor: '#0a0a0f',
  },
  ios: {
    backgroundColor: '#0a0a0f',
    contentInset: 'automatic',
    preferredContentMode: 'mobile',
  },
};

export default config;
