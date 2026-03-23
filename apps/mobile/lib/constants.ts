import Constants from 'expo-constants';
import { Platform } from 'react-native';

function getApiBaseUrl(): string {
  const envUrl = Constants.expoConfig?.extra?.apiUrl ?? process.env.EXPO_PUBLIC_API_URL;
  if (envUrl) return envUrl;

  // Physical device via Expo Go — use your machine's LAN IP
  // Android emulator uses 10.0.2.2, iOS simulator uses localhost
  if (__DEV__) {
    return 'http://192.168.100.11:3000/api/v1';
  }

  return 'http://localhost:3000/api/v1';
}

export const API_BASE_URL = getApiBaseUrl();

export const DEFAULT_PAGE_SIZE = 20;

export const STALE_TIME_LIST = 30_000; // 30 seconds
export const STALE_TIME_DETAIL = 60_000; // 60 seconds

export const SEARCH_DEBOUNCE_MS = 300;

export const MAX_ALERT_RULES = 10;

export const PRICE_CURRENCY = 'MYR';
export const PRICE_SYMBOL = 'RM';
