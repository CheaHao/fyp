import React from 'react';
import { View, Text, FlatList, TouchableOpacity, ActivityIndicator } from 'react-native';
import { useRouter } from 'expo-router';
import { Heart, ChevronRight } from 'lucide-react-native';
import { useTheme } from '@/lib/theme';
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
      <View className="flex-1 items-center justify-center bg-white dark:bg-slate-950">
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
      className="bg-white dark:bg-slate-950"
      contentContainerStyle={{ padding: 16, gap: 12 }}
      renderItem={({ item }: { item: AidProgram }) => (
        <TouchableOpacity
          onPress={() => router.push(`/aid/${item.aidProgramId}`)}
          activeOpacity={0.7}
        >
          <Card style={{ padding: 16 }}>
            <View className="flex-row items-center gap-3">
              <View className="w-11 h-11 rounded-lg items-center justify-center bg-primary-500/10 dark:bg-primary-400/10">
                <Heart size={24} color={theme.colors.primary} />
              </View>
              <View className="flex-1 gap-0.5">
                <Text className="text-base leading-[22px] font-medium text-gray-900 dark:text-gray-50">
                  {item.name}
                </Text>
                {item.description && (
                  <Text
                    numberOfLines={2}
                    className="text-[13px] leading-[18px] text-gray-500 dark:text-gray-400"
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
