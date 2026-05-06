import Constants from 'expo-constants';
import { Platform } from 'react-native';

function getApiBaseUrl(): string {
  const envUrl = Constants.expoConfig?.extra?.apiUrl ?? process.env.EXPO_PUBLIC_API_URL;
  if (envUrl) return envUrl;

  // Auto-detect dev machine's LAN IP from Expo's debugger connection
  // so it works on any network (WiFi, hotspot, etc.) without hardcoding
  if (__DEV__) {
    const debuggerHost =
      Constants.expoConfig?.hostUri ?? Constants.manifest2?.extra?.expoGo?.debuggerHost;
    const lanIp = debuggerHost?.split(':')[0];
    if (lanIp) {
      return `http://${lanIp}:3000/api/v1`;
    }
    // Fallback for emulators
    if (Platform.OS === 'android') {
      return 'http://10.0.2.2:3000/api/v1';
    }
    return 'http://localhost:3000/api/v1';
  }

  return 'http://localhost:3000/api/v1';
}

export const API_BASE_URL = getApiBaseUrl();

export const DEFAULT_PAGE_SIZE = 20;

export const EMAIL_VERIFICATION_ENABLED =
  (
    Constants.expoConfig?.extra?.emailVerificationEnabled ??
    process.env.EXPO_PUBLIC_EMAIL_VERIFICATION_ENABLED ??
    'true'
  )
    .toString()
    .toLowerCase() !== 'false';

export const STALE_TIME_LIST = 30_000; // 30 seconds
export const STALE_TIME_DETAIL = 60_000; // 60 seconds

export const SEARCH_DEBOUNCE_MS = 300;

export const MAX_ALERT_RULES = 10;

export const PRICE_CURRENCY = 'MYR';
export const PRICE_SYMBOL = 'RM';
