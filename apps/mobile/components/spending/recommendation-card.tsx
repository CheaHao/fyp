import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import {
  MapPin,
  TrendingDown,
  AlertTriangle,
  ArrowRightLeft,
  Shield,
  ShoppingCart,
} from 'lucide-react-native';
import { Card } from '@/components/ui';
import { spacing, typography, radius, useTheme } from '@/lib/theme';
import { formatPrice } from '@/lib/utils';
import { RecommendationType } from '@/types';
import type { Recommendation } from '@/types';

const TYPE_CONFIG: Record<
  RecommendationType,
  { icon: typeof MapPin; label: string; color: string }
> = {
  [RecommendationType.CHEAPER_STORE]: { icon: MapPin, label: 'Cheaper Store', color: '#3B82F6' },
  [RecommendationType.PRICE_DROP_TIMING]: {
    icon: TrendingDown,
    label: 'Price Drop',
    color: '#22C55E',
  },
  [RecommendationType.BUDGET_INSIGHT]: {
    icon: AlertTriangle,
    label: 'Budget Alert',
    color: '#F59E0B',
  },
  [RecommendationType.CHEAPER_ALTERNATIVE]: {
    icon: ArrowRightLeft,
    label: 'Alternative',
    color: '#8B5CF6',
  },
  [RecommendationType.AID_NUDGE]: { icon: Shield, label: 'Aid Eligible', color: '#EC4899' },
  [RecommendationType.OPTIMAL_CART_STORE]: {
    icon: ShoppingCart,
    label: 'Cart Savings',
    color: '#06B6D4',
  },
};

function formatImpact(recommendation: Recommendation): string | null {
  if (recommendation.impactAmount <= 0) return null;
  if (recommendation.type === RecommendationType.BUDGET_INSIGHT) {
    return `↑ ${recommendation.impactAmount.toFixed(0)}%`;
  }
  return `Save ${formatPrice(recommendation.impactAmount)}`;
}

export function RecommendationCard({ recommendation }: { recommendation: Recommendation }) {
  const theme = useTheme();
  const config = TYPE_CONFIG[recommendation.type];
  const Icon = config.icon;
  const impact = formatImpact(recommendation);
  const popularityCount = recommendation.metadata?.popularityCount as number | undefined;

  return (
    <Card
      style={StyleSheet.flatten([
        styles.card,
        { backgroundColor: theme.colors.surface, borderColor: theme.colors.border },
      ])}
    >
      <View style={[styles.accentBar, { backgroundColor: config.color }]} />
      <View style={styles.body}>
        <View style={styles.topRow}>
          <Icon size={15} color={config.color} />
          <Text style={[typography.captionMedium, { color: config.color, flex: 1 }]}>
            {config.label}
          </Text>
          {impact ? (
            <Text style={[styles.impactText, { color: theme.colors.primary }]}>{impact}</Text>
          ) : null}
        </View>

        <Text style={[typography.bodySemibold, { color: theme.colors.text }]}>
          {recommendation.title}
        </Text>

        <Text style={[typography.body, { color: theme.colors.textSecondary }]}>
          {recommendation.description}
        </Text>

        {popularityCount != null && popularityCount > 0 ? (
          <Text style={[typography.caption, { color: '#059669' }]}>
            Popular — {popularityCount} {popularityCount === 1 ? 'buyer' : 'buyers'}
          </Text>
        ) : null}
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    overflow: 'hidden',
    borderWidth: 1,
    borderRadius: radius.lg,
  },
  accentBar: {
    width: 4,
  },
  body: {
    flex: 1,
    padding: spacing.lg,
    gap: spacing.sm,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  impactText: {
    fontSize: 14,
    fontWeight: '700',
  },
});
