import React, { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Image, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import * as SecureStore from 'expo-secure-store';
import { ChevronRight, Store, Wallet } from 'lucide-react-native';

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
      {program.description && (
        <Text
          style={[typography.caption, { color: theme.colors.textSecondary, marginTop: spacing.sm }]}
        >
          {program.description}
        </Text>
      )}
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

  const balanceStorageKey = useMemo(
    () => `aid-balance:${user?.userId ?? 'guest'}:${programId || 'sara'}`,
    [programId, user?.userId],
  );
  const [balanceInput, setBalanceInput] = useState('0.00');
  const [currentBalance, setCurrentBalance] = useState(0);
  const [savingBalance, setSavingBalance] = useState(false);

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
      {showHero ? <SaraHeroCard program={program} /> : null}

      <Card style={styles.balanceCard}>
        <Text style={[typography.h3, { color: theme.colors.text }]}>Current Balance</Text>
        <Text style={[styles.balanceValue, { color: theme.colors.text }]}>
          {formatPrice(currentBalance)}
        </Text>
        <Text style={[typography.caption, { color: theme.colors.textSecondary, marginTop: 2 }]}>
          Update the amount below and tap save.
        </Text>

        <Input
          label="Balance amount"
          value={balanceInput}
          onChangeText={setBalanceInput}
          placeholder="0.00"
          keyboardType="decimal-pad"
          containerStyle={{ marginTop: spacing.md }}
        />

        <Button
          title="Save Balance"
          onPress={handleSaveBalance}
          loading={savingBalance}
          fullWidth
          style={{ marginTop: spacing.md }}
        />
      </Card>

      <Card style={styles.supermarketCard}>
        <View style={styles.sectionTitleRow}>
          <View style={styles.sectionHeadingRow}>
            <Store size={18} color={theme.colors.primary} />
            <Text style={[typography.h3, { color: theme.colors.text }]}>Eligible Supermarkets</Text>
          </View>
          {onOpenMap ? (
            <TouchableOpacity
              onPress={onOpenMap}
              activeOpacity={0.7}
              style={[styles.mapButton, { borderColor: theme.colors.border }]}
            >
              <Text style={[typography.bodySemibold, { color: theme.colors.text }]}> {'>'} </Text>
            </TouchableOpacity>
          ) : null}
        </View>

        {eligibleSupermarkets.length === 0 ? (
          <EmptyState
            title="No eligible supermarkets"
            description="No participating supermarkets are currently linked to this program."
          />
        ) : (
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
                  index !== eligibleSupermarkets.length - 1 && {
                    borderBottomWidth: StyleSheet.hairlineWidth,
                    borderBottomColor: theme.colors.border,
                  },
                ]}
              >
                <View style={[styles.storeLogo, { backgroundColor: theme.colors.surface }]}>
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
                <View style={styles.storeCopy}>
                  <Text style={[typography.bodySemibold, { color: theme.colors.text }]}>
                    {supermarketName}
                  </Text>
                  <Text
                    style={[
                      typography.caption,
                      { color: theme.colors.textSecondary, marginTop: 2 },
                    ]}
                  >
                    Participating in this aid program
                  </Text>
                </View>
              </View>
            );
          })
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
    padding: spacing['2xl'],
  },
  balanceValue: {
    fontSize: 30,
    lineHeight: 36,
    fontWeight: '700',
    marginTop: spacing.xs,
  },
  supermarketCard: {
    padding: spacing['2xl'],
  },
  sectionTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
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
  storeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.md,
  },
  storeLogo: {
    width: 40,
    height: 40,
    borderRadius: 12,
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
    width: 28,
    height: 28,
    borderRadius: 999,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  storeCopy: {
    flex: 1,
  },
});
