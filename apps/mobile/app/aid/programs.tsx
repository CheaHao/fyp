import React from 'react';
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
} from 'react-native';
import { useRouter, Stack } from 'expo-router';
import { Heart, ChevronRight } from 'lucide-react-native';
import { useTheme, typography, spacing, radius } from '@/lib/theme';
import { useAidPrograms } from '@/hooks/use-aid';
import { Card, Badge, EmptyState } from '@/components/ui';
import type { AidProgram } from '@/types';

export default function AidProgramsScreen() {
  const theme = useTheme();
  const router = useRouter();
  const { data, isLoading } = useAidPrograms();

  const programs = data?.data ?? [];

  if (isLoading) {
    return (
      <View style={[styles.center, { backgroundColor: theme.colors.background }]}>
        <ActivityIndicator size="large" color={theme.colors.primary} />
      </View>
    );
  }

  if (programs.length === 0) {
    return (
      <>
        <Stack.Screen options={{ title: 'Aid Programs' }} />
        <EmptyState
          icon={<Heart size={48} color={theme.colors.textTertiary} />}
          title="No Aid Programs"
          description="Government aid programs will appear here when available"
        />
      </>
    );
  }

  return (
    <>
      <Stack.Screen options={{ title: 'Aid Programs' }} />
      <FlatList
        data={programs}
        keyExtractor={(p) => p.aidProgramId}
        contentContainerStyle={[styles.list, { backgroundColor: theme.colors.background }]}
        renderItem={({ item }: { item: AidProgram }) => (
          <TouchableOpacity
            onPress={() => router.push(`/aid/${item.aidProgramId}`)}
            activeOpacity={0.7}
          >
            <Card style={styles.card}>
              <View style={styles.cardRow}>
                <View style={[styles.icon, { backgroundColor: theme.colors.primary + '10' }]}>
                  <Heart size={20} color={theme.colors.primary} />
                </View>
                <View style={styles.cardInfo}>
                  <Text style={[typography.bodyMedium, { color: theme.colors.text }]}>
                    {item.name}
                  </Text>
                  {item.description && (
                    <Text
                      numberOfLines={2}
                      style={[typography.caption, { color: theme.colors.textSecondary }]}
                    >
                      {item.description}
                    </Text>
                  )}
                  <Badge label="Available" variant="success" />
                </View>
                <ChevronRight size={18} color={theme.colors.textTertiary} />
              </View>
            </Card>
          </TouchableOpacity>
        )}
      />
    </>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  list: {
    padding: spacing.lg,
    gap: spacing.md,
    flexGrow: 1,
  },
  card: {
    padding: spacing.lg,
  },
  cardRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  icon: {
    width: 40,
    height: 40,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: spacing.md,
  },
  cardInfo: {
    flex: 1,
    gap: spacing.xs,
  },
});
