import React, { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import {
  ChevronDown,
  ChevronRight,
  Info,
  MapPinned,
  Search,
  Store,
  Wallet,
} from 'lucide-react-native';

import { useAidEligibleSupermarkets } from '@/hooks/use-aid';
import { useSupermarkets } from '@/hooks/use-retailers';
import { getSupermarketImage } from '@/lib/supermarket-branding';
import { FEATURED_SUPERMARKETS, MYKASIH_MERCHANTS } from '@/lib/mykasih-merchants';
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
  const { isLoading: supermarketsLoading } = useSupermarkets();

  const programId = program?.aidProgramId ?? '';
  const { data: eligibilityData, isLoading: eligibilityLoading } =
    useAidEligibleSupermarkets(programId);
  const eligibleRecords = eligibilityData ?? [];

  const eligibleCount = useMemo(
    () => eligibleRecords.filter((item) => item.eligible === true).length,
    [eligibleRecords],
  );

  const [isSupermarketsExpanded, setIsSupermarketsExpanded] = useState(false);
  const [supermarketSearch, setSupermarketSearch] = useState('');

  // The list is split into a fixed set of "featured" supermarkets that the app
  // fully supports (logos, price tracking) and the rest of the MyKasih merchant
  // partners (name only). Featured names are short brands (e.g. "AEON"); the
  // MyKasih list holds their longer legal names (e.g. "AEON BiG"), so we exclude
  // those from the long list by keyword match to avoid duplicates.
  const otherMerchants = useMemo(() => {
    const keywords = FEATURED_SUPERMARKETS.map((name) => name.trim().toLowerCase());
    return MYKASIH_MERCHANTS.filter((name) => {
      const lower = name.toLowerCase();
      return !keywords.some((keyword) => lower.includes(keyword));
    });
  }, []);

  const totalMerchantCount = FEATURED_SUPERMARKETS.length + otherMerchants.length;

  const query = supermarketSearch.trim().toLowerCase();

  const filteredFeatured = useMemo(
    () => FEATURED_SUPERMARKETS.filter((name) => !query || name.toLowerCase().includes(query)),
    [query],
  );
  const filteredOthers = useMemo(
    () => otherMerchants.filter((name) => !query || name.toLowerCase().includes(query)),
    [otherMerchants, query],
  );
  const filteredTotal = filteredFeatured.length + filteredOthers.length;

  const isSaraProgram = matchesSara(program?.name) || matchesSara(program?.description);

  const supermarketPreview = useMemo(() => {
    if (totalMerchantCount === 0) return 'No participating supermarkets linked yet.';
    const names = FEATURED_SUPERMARKETS.slice(0, 2);
    return `${names.join(', ')} +${totalMerchantCount - names.length} more`;
  }, [totalMerchantCount]);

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

        {isSaraProgram && totalMerchantCount > 0 ? (
          <View style={styles.disclaimer}>
            <Info size={14} color="#f59e0b" style={{ marginTop: 1, flexShrink: 0 }} />
            <Text style={styles.disclaimerText}>
              <Text style={{ fontWeight: '600' }}>Disclaimer:</Text> Merchant list sourced from
              MyKasih. For the latest official list, please visit the MyKasih website.
            </Text>
          </View>
        ) : null}

        {totalMerchantCount === 0 ? (
          <EmptyState
            title="No participating supermarkets"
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
                  {isSupermarketsExpanded
                    ? 'Hide participating supermarkets'
                    : 'Show participating supermarkets'}
                </Text>
                <Text style={[typography.small, { color: theme.colors.textSecondary }]}>
                  {isSupermarketsExpanded
                    ? `${totalMerchantCount} participating merchants — tap to collapse.`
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
              <>
                <View
                  style={[
                    styles.searchRow,
                    { backgroundColor: theme.colors.background, borderColor: theme.colors.border },
                  ]}
                >
                  <Search size={16} color={theme.colors.textTertiary} />
                  <TextInput
                    value={supermarketSearch}
                    onChangeText={setSupermarketSearch}
                    placeholder="Search merchant name..."
                    placeholderTextColor={theme.colors.textTertiary}
                    autoCorrect={false}
                    autoCapitalize="none"
                    style={[styles.searchInput, { color: theme.colors.text }]}
                  />
                </View>

                <Text
                  style={[
                    typography.small,
                    { color: theme.colors.textSecondary, marginBottom: spacing.xs },
                  ]}
                >
                  {filteredTotal} of {totalMerchantCount} merchants
                </Text>

                {filteredTotal === 0 ? (
                  <Text
                    style={[
                      typography.caption,
                      {
                        color: theme.colors.textSecondary,
                        paddingVertical: spacing.md,
                        textAlign: 'center',
                      },
                    ]}
                  >
                    No merchants match &ldquo;{supermarketSearch}&rdquo;.
                  </Text>
                ) : (
                  <>
                    {filteredFeatured.length > 0 ? (
                      <>
                        <Text style={[styles.sectionLabel, { color: theme.colors.primary }]}>
                          Featured supermarkets in this app
                        </Text>
                        {filteredFeatured.map((name, index) => {
                          const supermarketLogo = getSupermarketImage(name);
                          const isLotus = name.toLowerCase().includes('lotus');

                          return (
                            <View
                              key={`featured:${name}`}
                              style={[
                                styles.storeRow,
                                index !== filteredFeatured.length - 1 && {
                                  borderBottomWidth: StyleSheet.hairlineWidth,
                                  borderBottomColor: theme.colors.border,
                                },
                              ]}
                            >
                              <View
                                style={[
                                  styles.storeLogo,
                                  { backgroundColor: theme.colors.background },
                                ]}
                              >
                                {supermarketLogo ? (
                                  <Image
                                    source={supermarketLogo}
                                    resizeMode={isLotus ? 'cover' : 'contain'}
                                    style={
                                      isLotus ? styles.storeLogoImageLotus : styles.storeLogoImage
                                    }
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
                                {name}
                              </Text>
                            </View>
                          );
                        })}
                      </>
                    ) : null}

                    {filteredOthers.length > 0 ? (
                      <>
                        <Text
                          style={[styles.sectionLabel, { color: theme.colors.textSecondary }]}
                        >
                          Other MyKasih merchants
                        </Text>
                        {filteredOthers.map((name, index) => (
                          <View
                            key={`other:${name}`}
                            style={[
                              styles.storeRow,
                              index !== filteredOthers.length - 1 && {
                                borderBottomWidth: StyleSheet.hairlineWidth,
                                borderBottomColor: theme.colors.border,
                              },
                            ]}
                          >
                            <Text
                              style={[
                                typography.captionMedium,
                                styles.storeName,
                                { color: theme.colors.text },
                              ]}
                            >
                              {name}
                            </Text>
                          </View>
                        ))}
                      </>
                    ) : null}
                  </>
                )}
              </>
            ) : (
              <View style={styles.previewBadgeRow}>
                {FEATURED_SUPERMARKETS.map((name) => (
                  <View
                    key={`chip:${name}`}
                    style={[
                      styles.previewBadge,
                      {
                        backgroundColor: theme.colors.background,
                        borderColor: theme.colors.border,
                      },
                    ]}
                  >
                    <Text style={[typography.small, { color: theme.colors.text }]}>{name}</Text>
                  </View>
                ))}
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
  searchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    borderWidth: 1,
    borderRadius: radius.lg,
    paddingHorizontal: spacing.md,
    height: 42,
    marginBottom: spacing.sm,
  },
  sectionLabel: {
    fontSize: 11,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginTop: spacing.sm,
    marginBottom: spacing.xs,
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
    padding: 0,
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
