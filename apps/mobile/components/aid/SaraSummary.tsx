import React, { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Image, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import * as SecureStore from 'expo-secure-store';
import { ChevronDown, ChevronRight, MapPinned, Store, Wallet } from 'lucide-react-native';

import { useAuth } from '@/contexts/auth-context';
import { useAidEligibleSupermarkets } from '@/hooks/use-aid';
import { useSupermarkets } from '@/hooks/use-retailers';
import { getSupermarketImage } from '@/lib/supermarket-branding';
import { useTheme, typography, spacing, radius } from '@/lib/theme';
import { formatPrice } from '@/lib/utils';
import { Button, Card, EmptyState, Input } from '@/components/ui';
import { SaraRecommendations } from './SaraRecommendations';
import type { AidProgram } from '@/types';

function parseBalance(value: string | number | null | undefined): number {
  if (value == null) return Number.NaN;
  if (typeof value === 'number') return Number.isFinite(value) ? value : Number.NaN;

  const normalized = value.trim().replace(/[^0-9.-]/g, '');
  if (!normalized || normalized === '-' || normalized === '.' || normalized === '-.') {
    return Number.NaN;
  }

  const parsed = Number.parseFloat(normalized);
  return Number.isFinite(parsed) ? parsed : Number.NaN;
}

interface SaraSummaryProps {
  program: AidProgram | null;
  loading?: boolean;
  showHero?: boolean;
  onOpenMap?: () => void;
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
  const { user } = useAuth();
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

  const balanceStorageKey = useMemo(
    () => `aid-balance:${user?.userId ?? 'guest'}:${programId || 'sara'}`,
    [programId, user?.userId],
  );
  const [balanceInput, setBalanceInput] = useState('0.00');
  const [currentBalance, setCurrentBalance] = useState(0);
  const [savingBalance, setSavingBalance] = useState(false);
  const [isSupermarketsExpanded, setIsSupermarketsExpanded] = useState(false);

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

  useEffect(() => {
    let active = true;

    async function loadBalance() {
      let storedBalance: string | null = null;

      try {
        storedBalance = await SecureStore.getItemAsync(balanceStorageKey);
      } catch {
        storedBalance = null;
      }

      if (!active) return;

      const initialBalance =
        storedBalance ?? (program?.balance != null ? String(program.balance) : '0.00');
      const parsedValue = parseBalance(initialBalance);
      const parsedBalance = Number.isFinite(parsedValue) ? parsedValue : 0;
      setCurrentBalance(parsedBalance);
      setBalanceInput(parsedBalance.toFixed(2));
    }

    loadBalance();

    return () => {
      active = false;
    };
  }, [balanceStorageKey, program?.balance]);

  const saveBalance = async (nextBalance: number) => {
    const normalizedBalance = nextBalance.toFixed(2);
    setCurrentBalance(nextBalance);
    setBalanceInput(normalizedBalance);

    try {
      await SecureStore.setItemAsync(balanceStorageKey, normalizedBalance);
    } catch {
      // Keep the updated value in-memory even if device storage is unavailable.
    }
  };

  const handleSaveBalance = async () => {
    const nextBalance = parseBalance(balanceInput);
    if (!Number.isFinite(nextBalance)) {
      setBalanceInput(currentBalance.toFixed(2));
      return;
    }

    try {
      setSavingBalance(true);
      await saveBalance(nextBalance);
    } finally {
      setSavingBalance(false);
    }
  };

  if (loading || !program || eligibilityLoading || supermarketsLoading) {
    return (
      <View style={[styles.center, { backgroundColor: theme.colors.background }]}>
        <ActivityIndicator size="large" color={theme.colors.primary} />
      </View>
    );
  }

  return (
    <View style={styles.wrapper}>
      <Card style={[styles.balanceCard, { backgroundColor: theme.colors.surface }]}>
        <View style={styles.compactSectionHeader}>
          <View style={[styles.sectionIcon, { backgroundColor: theme.colors.primary + '12' }]}>
            <Wallet size={16} color={theme.colors.primary} />
          </View>
          <View style={styles.sectionCopy}>
            <Text style={[typography.captionMedium, { color: theme.colors.text }]}>
              Current balance
            </Text>
            <Text style={[typography.small, { color: theme.colors.textSecondary }]}>
              Saved on this device
            </Text>
          </View>
        </View>
        <Text style={[styles.balanceValue, { color: theme.colors.text }]}>
          {formatPrice(currentBalance)}
        </Text>
        <Text
          style={[typography.small, { color: theme.colors.textSecondary, marginTop: spacing.xs }]}
        >
          Update the amount below before your next grocery run.
        </Text>

        <View style={styles.balanceControlsRow}>
          <Input
            value={balanceInput}
            onChangeText={setBalanceInput}
            placeholder="0.00"
            keyboardType="decimal-pad"
            containerStyle={styles.balanceInput}
          />
          <Button
            title="Save"
            onPress={handleSaveBalance}
            loading={savingBalance}
            size="md"
            style={styles.balanceButton}
          />
        </View>
      </Card>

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
                <Text style={[typography.small, { color: '#FFFFFF', fontWeight: '700' }]}>
                  Map
                </Text>
              </TouchableOpacity>
            ) : null}
          </View>
        </View>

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
  balanceCard: {
    padding: spacing.lg,
  },
  balanceValue: {
    fontSize: 24,
    lineHeight: 30,
    fontWeight: '700',
    marginTop: spacing.md,
  },
  balanceControlsRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: spacing.sm,
    marginTop: spacing.md,
  },
  balanceInput: {
    flex: 1,
  },
  balanceButton: {
    minWidth: 88,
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
});
