import React, { useMemo } from 'react';
import {
  ActivityIndicator,
  ScrollView,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { ChevronRight, Heart } from 'lucide-react-native';

import { useAidPrograms } from '@/hooks/use-aid';
import { useTheme, spacing, typography, radius } from '@/lib/theme';
import { Card, EmptyState } from '@/components/ui';
import { SaraHeroCard } from '@/components/aid/SaraSummary';
import type { AidProgram } from '@/types';

function matchesSara(text?: string | null) {
  const value = text?.toLowerCase() ?? '';
  return value.includes('sara') || value.includes('sumbangan asas') || value.includes('rahmah');
}

export default function AidScreen() {
  const theme = useTheme();
  const router = useRouter();
  const { data, isLoading } = useAidPrograms({ limit: 100 });

  const programs = data?.data ?? [];

  const { saraProgram, otherPrograms } = useMemo(() => {
    const found = programs.find((program) => matchesSara(program.name) || matchesSara(program.description)) ?? null;
    return {
      saraProgram: found,
      otherPrograms: programs.filter((program) => program.aidProgramId !== found?.aidProgramId),
    };
  }, [programs]);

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
    <ScrollView
      className="flex-1 bg-white dark:bg-slate-950"
      contentContainerStyle={{ padding: spacing.lg, paddingBottom: spacing['4xl'], gap: spacing.md }}
    >
      {saraProgram ? (
        <SaraHeroCard
          program={saraProgram}
          onPress={() => router.push(`/aid/${saraProgram.aidProgramId}`)}
        />
      ) : null}

      <View style={{ gap: spacing.md }}>
        {otherPrograms.map((item) => (
          <AidProgramCard
            key={item.aidProgramId}
            program={item}
            onPress={() => router.push(`/aid/${item.aidProgramId}`)}
          />
        ))}
      </View>
    </ScrollView>
  );
}

function AidProgramCard({
  program,
  onPress,
}: {
  program: AidProgram;
  onPress: () => void;
}) {
  const theme = useTheme();

  return (
    <TouchableOpacity onPress={onPress} activeOpacity={0.78}>
      <Card style={{ padding: spacing.lg }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md }}>
          <View
            style={{
              width: 44,
              height: 44,
              borderRadius: radius.md,
              alignItems: 'center',
              justifyContent: 'center',
              backgroundColor: theme.colors.primary + '10',
            }}
          >
            <Heart size={18} color={theme.colors.primary} />
          </View>
          <View style={{ flex: 1, gap: 4 }}>
            <Text style={[typography.bodyMedium, { color: theme.colors.text }]}>{program.name}</Text>
            {program.description ? (
              <Text numberOfLines={2} style={[typography.caption, { color: theme.colors.textSecondary }]}>
                {program.description}
              </Text>
            ) : null}
          </View>
          <ChevronRight size={18} color={theme.colors.textTertiary} />
        </View>
      </Card>
    </TouchableOpacity>
  );
}
