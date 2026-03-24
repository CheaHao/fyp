import React from 'react';
import { View, Text, StyleSheet, FlatList } from 'react-native';
import { Stack } from 'expo-router';
import { useTheme, typography, spacing } from '@/lib/theme';
import { Bell } from 'lucide-react-native';

export default function NotificationsScreen() {
  const theme = useTheme();

  return (
    <View style={[styles.container, { backgroundColor: theme.colors.background }]}>
      <Stack.Screen options={{ title: 'Notifications' }} />
      <View style={styles.empty}>
        {/* @ts-ignore */}
        <Bell size={48} color={theme.colors.textTertiary} />
        <Text
          style={[typography.body, { color: theme.colors.textSecondary, marginTop: spacing.md }]}
        >
          No notifications yet
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  empty: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingBottom: 80,
  },
});
