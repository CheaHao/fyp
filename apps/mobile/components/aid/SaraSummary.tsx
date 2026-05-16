import React, { useMemo, useState } from 'react';
import { ActivityIndicator, Image, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { ChevronDown, ChevronRight, Info, MapPinned, Store, Wallet } from 'lucide-react-native';

import { useAidEligibleSupermarkets } from '@/hooks/use-aid';
import { useSupermarkets } from '@/hooks/use-retailers';
import { getSupermarketImage } from '@/lib/supermarket-branding';
import { useTheme, typography, spacing, radius } from '@/lib/theme';
import { formatPrice } from '@/lib/utils';
import { Card, EmptyState } from '@/components/ui';
import { SaraRecommendations } from './SaraRecommendations';
import type { AidProgram } from '@/types';

interface SaraSummaryProps {
  program: AidProgram | null;
  loading?: boolean;
  showHero?: boolean;
  onOpenMap?: () => void;
}

function matchesSara(text?: string | null) {
  const value = text?.toLowerCase() ?? '';
  return value.includes('sara') || value.includes('sumbangan asas') || value.includes('rahmah');
}

export function SaraHeroCard({ program, onPress }: { program: AidProgram; onPress?: () => void }) {
  const theme = useTheme();

  const content = (
    <Card style={[styles.heroCard, { backgroundColor: theme.colors.surface }]}>
      <View style={styles.heroAccent} />
      <View style={styles.heroTopRow}>
        <View style={[styles.heroIcon, { backgroundColor: theme.colors.primary + '14' }]}>
          <Wallet size={28} color={theme.colors.primary} />
        </View>
        <View style={styles.heroCopy}>
          <Text style={[typography.small, { color: theme.colors.textSecondary }]}>SARA</Text>
          <Text style={[typography.h2, { color: theme.colors.text, marginTop: 2 }]}>
            Sumbangan Asas Rahmah
          </Text>
        </View>
        {onPress ? <ChevronRight size={18} color={theme.colors.textTertiary} /> : null}
      </View>
      <Text style={[typography.body, { color: theme.colors.textSecondary, marginTop: spacing.md }]}>
        {program.name}
      </Text>
      {program.description ? (
        <Text
          style={[typography.caption, { color: theme.colors.textSecondary, marginTop: spacing.sm }]}
        >
          {program.description}
        </Text>
      ) : null}
    </Card>
  );

  if (!onPress) return content;

  return (
    <TouchableOpacity onPress={onPress} activeOpacity={0.82}>
      {content}
    </TouchableOpacity>
  );
}

export function SaraSummary({
  program,
  loading = false,
  showHero = true,
  onOpenMap,
}: SaraSummaryProps) {
  const theme = useTheme();
  const { data: supermarketsData, isLoading: supermarketsLoading } = useSupermarkets();

  const programId = program?.aidProgramId ?? '';
  const { data: eligibilityData, isLoading: eligibilityLoading } =
    useAidEligibleSupermarkets(programId);
  const eligibleRecords = eligibilityData ?? [];

  const supermarketNameById = useMemo(() => {
    const items = supermarketsData?.data ?? [];
    return new Map(items.map((item) => [item.supermarketId, item.name]));
  }, [supermarketsData?.data]);

  const eligibleSupermarkets = useMemo(
    () => eligibleRecords.filter((item) => item.eligible === true),
    [eligibleRecords],
  );
  const eligibleCount = eligibleSupermarkets.length;

  const [isSupermarketsExpanded, setIsSupermarketsExpanded] = useState(false);

  const isSaraProgram = matchesSara(program?.name) || matchesSara(program?.description);

  const supermarketPreview = useMemo(() => {
    if (eligibleCount === 0) return 'No participating supermarkets linked yet.';

    const names = eligibleSupermarkets
      .slice(0, 2)
      .map((item) => supermarketNameById.get(item.supermarketId) ?? item.supermarketId);

    if (eligibleCount <= 2) {
      return names.join(', ');
    }

    return `${names.join(', ')} +${eligibleCount - 2} more`;
  }, [eligibleCount, eligibleSupermarkets, supermarketNameById]);

  if (loading || !program || eligibilityLoading || supermarketsLoading) {
    return (
      <View style={[styles.center, { backgroundColor: theme.colors.background }]}>
        <ActivityIndicator size="large" color={theme.colors.primary} />
      </View>
    );
  }

  return (
    <View style={styles.wrapper}>
      <Card style={[styles.supermarketCard, { backgroundColor: theme.colors.surface }]}>
        <View style={styles.sectionTitleRow}>
          <View style={styles.sectionHeadingRow}>
            <View style={[styles.sectionIcon, { backgroundColor: theme.colors.primary + '12' }]}>
              <Store size={16} color={theme.colors.primary} />
            </View>
            <View style={styles.sectionCopy}>
              <Text style={[typography.captionMedium, { color: theme.colors.text }]}>
                Eligible supermarkets
              </Text>
              <Text style={[typography.small, { color: theme.colors.textSecondary }]}>
                {eligibleCount} participating store{eligibleCount === 1 ? '' : 's'}
              </Text>
            </View>
          </View>
          <View style={styles.sectionActions}>
            <View style={[styles.countBadge, { backgroundColor: theme.colors.primary + '12' }]}>
              <Text style={[typography.small, { color: theme.colors.primary, fontWeight: '600' }]}>
                {eligibleCount}
              </Text>
            </View>
            {onOpenMap ? (
              <TouchableOpacity
                onPress={onOpenMap}
                activeOpacity={0.7}
                style={[styles.mapButton, { backgroundColor: theme.colors.primary }]}
              >
                <MapPinned size={14} color="#FFFFFF" />
                <Text style={[typography.small, { color: '#FFFFFF', fontWeight: '700' }]}>Map</Text>
              </TouchableOpacity>
            ) : null}
          </View>
        </View>

        {isSaraProgram && eligibleCount > 0 ? (
          <View style={styles.disclaimer}>
            <Info size={14} color="#f59e0b" style={{ marginTop: 1, flexShrink: 0 }} />
            <Text style={styles.disclaimerText}>
              <Text style={{ fontWeight: '600' }}>Disclaimer:</Text> This is only part of the list.
              For the full list of participating supermarkets, please visit the MySara official
              website.
            </Text>
          </View>
        ) : null}

        {eligibleCount === 0 ? (
          <EmptyState
            title="No eligible supermarkets"
            description="No participating supermarkets are currently linked to this program."
          />
        ) : (
          <>
            <TouchableOpacity
              onPress={() => setIsSupermarketsExpanded((value) => !value)}
              activeOpacity={0.82}
              style={[
                styles.supermarketAccordionToggle,
                {
                  backgroundColor: theme.colors.background,
                  borderColor: theme.colors.border,
                },
              ]}
            >
              <View style={styles.supermarketAccordionCopy}>
                <Text style={[typography.captionMedium, { color: theme.colors.text }]}>
                  {isSupermarketsExpanded ? 'Hide supermarket list' : 'Show supermarket list'}
                </Text>
                <Text style={[typography.small, { color: theme.colors.textSecondary }]}>
                  {isSupermarketsExpanded
                    ? 'Tap to collapse the participating supermarkets.'
                    : supermarketPreview}
                </Text>
              </View>
              <View
                style={[
                  styles.chevronBadge,
                  { backgroundColor: theme.colors.primary + '12' },
                  isSupermarketsExpanded && styles.chevronBadgeExpanded,
                ]}
              >
                <ChevronDown size={16} color={theme.colors.primary} />
              </View>
            </TouchableOpacity>

            {isSupermarketsExpanded ? (
              eligibleSupermarkets.map((store, index) => {
                const supermarketName =
                  supermarketNameById.get(store.supermarketId) ?? store.supermarketId;
                const supermarketLogo = getSupermarketImage(supermarketName);
                const isLotus = supermarketName.toLowerCase().includes('lotus');

                return (
                  <View
                    key={store.aidSupermarketEligibilityId}
                    style={[
                      styles.storeRow,
                      index !== eligibleCount - 1 && {
                        borderBottomWidth: StyleSheet.hairlineWidth,
                        borderBottomColor: theme.colors.border,
                      },
                    ]}
                  >
                    <View style={[styles.storeLogo, { backgroundColor: theme.colors.background }]}>
                      {supermarketLogo ? (
                        <Image
                          source={supermarketLogo}
                          resizeMode={isLotus ? 'cover' : 'contain'}
                          style={isLotus ? styles.storeLogoImageLotus : styles.storeLogoImage}
                        />
                      ) : (
                        <Store size={16} color={theme.colors.primary} />
                      )}
                    </View>
                    <Text
                      style={[
                        typography.captionMedium,
                        styles.storeName,
                        { color: theme.colors.text },
                      ]}
                    >
                      {supermarketName}
                    </Text>
                    <View
                      style={[styles.storeBadge, { backgroundColor: theme.colors.primary + '12' }]}
                    >
                      <Text
                        style={[
                          typography.small,
                          { color: theme.colors.primary, fontWeight: '600' },
                        ]}
                      >
                        Eligible
                      </Text>
                    </View>
                  </View>
                );
              })
            ) : (
              <View style={styles.previewBadgeRow}>
                {eligibleSupermarkets.slice(0, 3).map((store) => {
                  const supermarketName =
                    supermarketNameById.get(store.supermarketId) ?? store.supermarketId;

                  return (
                    <View
                      key={store.aidSupermarketEligibilityId}
                      style={[
                        styles.previewBadge,
                        {
                          backgroundColor: theme.colors.background,
                          borderColor: theme.colors.border,
                        },
                      ]}
                    >
                      <Text style={[typography.small, { color: theme.colors.text }]}>
                        {supermarketName}
                      </Text>
                    </View>
                  );
                })}
              </View>
            )}
          </>
        )}
      </Card>

      <SaraRecommendations programId={programId} />
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    gap: spacing.md,
  },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  summaryIntro: {
    borderWidth: 1,
    borderRadius: radius.xl,
    padding: spacing.lg,
  },
  summaryBadge: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    borderRadius: radius.full,
    paddingHorizontal: spacing.sm,
    paddingVertical: 6,
  },
  heroCard: {
    padding: spacing['2xl'],
    borderRadius: radius.xl,
    overflow: 'hidden',
  },
  heroAccent: {
    position: 'absolute',
    top: -20,
    right: -20,
    width: 80,
    height: 80,
    borderRadius: 999,
    backgroundColor: 'rgba(43, 138, 62, 0.08)',
  },
  heroTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  heroIcon: {
    width: 52,
    height: 52,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroCopy: {
    flex: 1,
  },
  supermarketCard: {
    padding: spacing.lg,
  },
  compactSectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  sectionIcon: {
    width: 32,
    height: 32,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sectionCopy: {
    flex: 1,
  },
  sectionTitleRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    marginBottom: spacing.md,
    gap: spacing.sm,
  },
  sectionHeadingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    flex: 1,
  },
  sectionActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  supermarketAccordionToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    borderWidth: 1,
    borderRadius: radius.lg,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
    marginBottom: spacing.sm,
  },
  supermarketAccordionCopy: {
    flex: 1,
    gap: 2,
  },
  chevronBadge: {
    width: 30,
    height: 30,
    borderRadius: radius.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chevronBadgeExpanded: {
    transform: [{ rotate: '180deg' }],
  },
  countBadge: {
    minWidth: 28,
    height: 28,
    borderRadius: radius.full,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.sm,
  },
  storeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.sm + 2,
  },
  storeLogo: {
    width: 34,
    height: 34,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  storeLogoImage: {
    width: '84%',
    height: '84%',
  },
  storeLogoImageLotus: {
    width: '100%',
    height: '100%',
  },
  mapButton: {
    height: 34,
    borderRadius: radius.full,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: spacing.md,
  },
  storeName: {
    flex: 1,
  },
  storeBadge: {
    borderRadius: radius.full,
    paddingHorizontal: spacing.sm,
    paddingVertical: 5,
  },
  previewBadgeRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs,
  },
  previewBadge: {
    borderWidth: 1,
    borderRadius: radius.full,
    paddingHorizontal: spacing.sm + 2,
    paddingVertical: 6,
  },
  disclaimer: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.xs + 2,
    borderWidth: 1,
    borderColor: '#fde68a',
    backgroundColor: '#fffbeb',
    borderRadius: radius.lg,
    paddingHorizontal: spacing.sm + 2,
    paddingVertical: spacing.sm,
    marginBottom: spacing.sm,
  },
  disclaimerText: {
    flex: 1,
    fontSize: 11,
    lineHeight: 16,
    color: '#92400e',
  },
});
