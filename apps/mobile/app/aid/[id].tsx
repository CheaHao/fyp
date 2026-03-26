import React from 'react';
import { ActivityIndicator, ScrollView, Text, View } from 'react-native';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useTheme, spacing, typography } from '@/lib/theme';

import { useAidProgram } from '@/hooks/use-aid';
import { SaraSummary } from '@/components/aid/SaraSummary';
import { EmptyState } from '@/components/ui';

function matchesSara(text?: string | null) {
  const value = text?.toLowerCase() ?? '';
  return value.includes('sara') || value.includes('sumbangan asas') || value.includes('rahmah');
}

export default function AidDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const theme = useTheme();
  const { data: program, isLoading } = useAidProgram(id);
  const isSaraProgram = matchesSara(program?.name) || matchesSara(program?.description);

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
        contentContainerStyle={{
          paddingHorizontal: spacing.lg,
          paddingTop: spacing.xl,
          paddingBottom: spacing['4xl'],
        }}
      >
        <View style={{ gap: spacing.lg }}>
          <View style={{ gap: spacing.sm }}>
            <View
              style={{
                alignSelf: 'flex-start',
                borderRadius: 999,
                paddingHorizontal: spacing.sm + 2,
                paddingVertical: 6,
                backgroundColor: theme.colors.primary + '10',
              }}
            >
              <Text style={[typography.small, { color: theme.colors.primary, fontWeight: '600' }]}>
                {isSaraProgram ? 'SARA aid' : 'Aid details'}
              </Text>
            </View>
            <Text style={[typography.h2, { color: theme.colors.text }]}>{program.name}</Text>
            {program.description ? (
              <Text style={[typography.caption, { color: theme.colors.textSecondary }]}>
                {program.description}
              </Text>
            ) : null}
          </View>

          <SaraSummary
            program={program}
            showHero={false}
            onOpenMap={() =>
              router.push({ pathname: '/aid/supermarkets-map', params: { programId: id } })
            }
          />
        </View>
      </ScrollView>
    </>
  );
}
