import type { CapacitorConfig } from '@capacitor/cli';
import { readFileSync } from 'node:fs';

// APP_TEST: the address of test/serve.mjs, only for the builds that test themselves.
const test = !!process.env.APP_TEST;
const config: CapacitorConfig = {
  appId: 'io.github.daiyanze.browsiege',
  appName: 'Browsiege',
  webDir: 'www',
  backgroundColor: '#1d1a24',
  loggingBehavior: test ? 'production' : 'none',
  server: { cleartext: test },
  android: { allowMixedContent: test, webContentsDebuggingEnabled: test },
  ios: { contentInset: 'never', scrollEnabled: false, webContentsDebuggingEnabled: test },
  plugins: {
    SystemBars: { hidden: true, initialViewportFitValueHint: 'cover' },
    CapacitorUpdater: {
      autoUpdate: 'off', updateUrl: '', statsUrl: '', channelUrl: '',
      appReadyTimeout: 10000, resetWhenUpdate: true, httpsOnly: !test,
      publicKey: readFileSync(process.env.APP_KEY || 'keys/update-public.pem', 'utf8'),
    },
  },
};
export default config;
