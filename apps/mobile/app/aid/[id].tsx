import React from 'react';
import { ActivityIndicator, ScrollView, View } from 'react-native';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useTheme } from '@/lib/theme';

import { useAidProgram } from '@/hooks/use-aid';
import { SaraSummary } from '@/components/aid/SaraSummary';
import { EmptyState } from '@/components/ui';

export default function AidDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const theme = useTheme();
  const { data: program, isLoading } = useAidProgram(id);

  if (isLoading) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
        <ActivityIndicator size="large" color={theme.colors.primary} />
      </View>
    );
  }

  if (!program) {
    return (
      <>
        <Stack.Screen options={{ title: 'Aid Program' }} />
        <EmptyState title="Program Not Found" />
      </>
    );
  }

  return (
    <>
      <Stack.Screen options={{ title: program.name }} />
      <ScrollView
        className="flex-1 bg-white dark:bg-slate-950"
        contentContainerStyle={{ padding: 16, paddingBottom: 32 }}
      >
        <SaraSummary
          program={program}
          showHero={false}
          onOpenMap={() => router.push({ pathname: '/aid/supermarkets-map', params: { programId: id } })}
        />
      </ScrollView>
    </>
  );
}
