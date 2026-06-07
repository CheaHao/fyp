import '../global.css';

import React, { useEffect, useRef } from 'react';
import { Stack, useRouter, useSegments } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { QueryClientProvider } from '@tanstack/react-query';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import * as Notifications from 'expo-notifications';
import { queryClient } from '@/lib/query-client';
import { AuthProvider, useAuth } from '@/contexts/auth-context';
import { useTheme } from '@/lib/theme';

function RootLayoutNav() {
  const { isAuthenticated, isLoading } = useAuth();
  const router = useRouter();
  const segments = useSegments();
  const theme = useTheme();
  const notificationListener = useRef<Notifications.EventSubscription | undefined>(undefined);
  const responseListener = useRef<Notifications.EventSubscription | undefined>(undefined);

  useEffect(() => {
    if (isLoading) return;

    const inAuth = segments[0] === '(auth)';

    if (!isAuthenticated && !inAuth) {
      router.replace('/(auth)/login');
    } else if (isAuthenticated && inAuth) {
      router.replace('/(tabs)');
    }
  }, [isAuthenticated, isLoading, segments]);

  // Handle notification taps — navigate to notifications screen
  useEffect(() => {
    notificationListener.current = Notifications.addNotificationReceivedListener(() => {
      // Invalidate unread count so badge updates
      queryClient.invalidateQueries({ queryKey: ['notifications'] });
    });

    responseListener.current = Notifications.addNotificationResponseReceivedListener(() => {
      router.push('/notifications');
    });

    return () => {
      notificationListener.current?.remove();
      responseListener.current?.remove();
    };
  }, [router]);

  return (
    <>
      <StatusBar style={theme.mode === 'dark' ? 'light' : 'dark'} />
      <Stack
        screenOptions={{
          headerShown: false,
          headerBackButtonDisplayMode: 'minimal',
        }}
      >
        <Stack.Screen name="(auth)" />
        <Stack.Screen name="(tabs)" />
        <Stack.Screen
          name="product/[id]"
          options={{ headerShown: true, title: '', presentation: 'card' }}
        />
        <Stack.Screen
          name="cart/[id]"
          options={{ headerShown: true, title: 'Cart', presentation: 'card' }}
        />
        <Stack.Screen
          name="cart/compare/[id]"
          options={{ headerShown: true, title: 'Compare Prices', presentation: 'card' }}
        />
        <Stack.Screen
          name="spending/add"
          options={{ headerShown: true, title: 'Add Spending', presentation: 'modal' }}
        />
        <Stack.Screen
          name="spending/analytics"
          options={{ headerShown: true, title: 'Analytics', presentation: 'card' }}
        />
        <Stack.Screen
          name="alerts/create"
          options={{ headerShown: true, title: 'Create Alert', presentation: 'modal' }}
        />
        <Stack.Screen
          name="alerts/[id]"
          options={{ headerShown: true, title: 'Alert Events', presentation: 'card' }}
        />
        <Stack.Screen
          name="aid/programs"
          options={{ headerShown: true, title: 'Aid Programs', presentation: 'card' }}
        />
        <Stack.Screen
          name="aid/[id]"
          options={{ headerShown: true, title: 'Aid Program', presentation: 'card' }}
        />
        <Stack.Screen
          name="aid/supermarkets-map"
          options={{ headerShown: true, title: 'Eligible Supermarkets', presentation: 'card' }}
        />
        <Stack.Screen
          name="notifications"
          options={{ headerShown: true, title: 'Notifications', presentation: 'card' }}
        />
        <Stack.Screen name="search" options={{ headerShown: false, presentation: 'card' }} />
        <Stack.Screen
          name="stores/map"
          options={{ headerShown: true, title: 'Store Locator', presentation: 'card' }}
        />
        <Stack.Screen
          name="preferences"
          options={{ headerShown: true, title: 'Preferences', presentation: 'card' }}
        />
      </Stack>
    </>
  );
}

export default function RootLayout() {
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <QueryClientProvider client={queryClient}>
        <AuthProvider>
          <RootLayoutNav />
        </AuthProvider>
      </QueryClientProvider>
    </GestureHandlerRootView>
  );
}
