import { Platform } from 'react-native';
import * as Device from 'expo-device';
import * as Notifications from 'expo-notifications';
import { apiClient } from './api-client';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: true,
    shouldShowBanner: true,
    shouldShowList: true,
  }),
});

export async function registerForPushNotifications(): Promise<string | null> {
  if (!Device.isDevice) {
    console.warn('Push notifications require a physical device');
    return null;
  }

  const { status: existingStatus } = await Notifications.getPermissionsAsync();
  let finalStatus = existingStatus;

  if (existingStatus !== 'granted') {
    const { status } = await Notifications.requestPermissionsAsync();
    finalStatus = status;
  }

  if (finalStatus !== 'granted') {
    return null;
  }

  // Android needs a notification channel
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync('default', {
      name: 'Default',
      importance: Notifications.AndroidImportance.HIGH,
      vibrationPattern: [0, 250, 250, 250],
    });
  }

  const tokenData = await Notifications.getDevicePushTokenAsync();
  return tokenData.data as string;
}

export async function registerDeviceToken(pushToken: string): Promise<void> {
  const deviceId = Device.modelId ?? Device.modelName ?? 'unknown';
  const platform = Platform.OS === 'ios' ? 'ios' : 'android';

  try {
    await apiClient.post('/device-tokens', {
      fcmToken: pushToken,
      platform,
      deviceId,
      appEnv: __DEV__ ? 'development' : 'production',
    });
  } catch {
    // Non-critical — don't block the user
    console.warn('Failed to register device token');
  }
}
