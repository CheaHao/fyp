import React from 'react';
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
} from 'react-native';
import { useRouter } from 'expo-router';
import { Heart, ChevronRight } from 'lucide-react-native';
import { useTheme, typography, spacing, radius } from '@/lib/theme';
import { useAidPrograms } from '@/hooks/use-aid';
import { Card, EmptyState } from '@/components/ui';
import type { AidProgram } from '@/types';

export default function AidScreen() {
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
      <EmptyState
        icon={<Heart size={48} color={theme.colors.textTertiary} />}
        title="No Aid Programs"
        description="Government aid programs will appear here when available"
      />
    );
  }

  return (
    <FlatList
      data={programs}
      keyExtractor={(p) => p.aidProgramId}
      style={{ backgroundColor: theme.colors.background }}
      contentContainerStyle={styles.list}
      renderItem={({ item }: { item: AidProgram }) => (
        <TouchableOpacity
          onPress={() => router.push(`/aid/${item.aidProgramId}`)}
          activeOpacity={0.7}
        >
          <Card style={styles.card}>
            <View style={styles.row}>
              <View style={[styles.icon, { backgroundColor: theme.colors.primary + '10' }]}>
                <Heart size={24} color={theme.colors.primary} />
              </View>
              <View style={styles.info}>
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
              </View>
              <ChevronRight size={18} color={theme.colors.textTertiary} />
            </View>
          </Card>
        </TouchableOpacity>
      )}
    />
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  list: {
    padding: spacing.lg,
    gap: spacing.md,
  },
  card: {
    padding: spacing.lg,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  icon: {
    width: 44,
    height: 44,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  info: {
    flex: 1,
    gap: 2,
  },
});
