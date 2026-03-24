import React from 'react';
import { View, Text, Image, StyleSheet } from 'react-native';
import { Package, Heart } from 'lucide-react-native';
import { useTheme, typography, spacing, radius, shadows } from '@/lib/theme';
import { formatPrice } from '@/lib/utils';

interface ProductCardProps {
  imageUrl?: string | null;
  emoji?: string;
  name: string;
  categoryName?: string | null;
  price?: string | number | null;
  isAidEligible?: boolean;
  cardWidth: number;
}

export function ProductCard({
  imageUrl,
  emoji,
  name,
  categoryName,
  price,
  isAidEligible,
  cardWidth,
}: ProductCardProps) {
  const theme = useTheme();
  const priceStr = price != null && price !== '' ? formatPrice(price) : null;

  return (
    <View style={[styles.card, { backgroundColor: '#FFFFFF', shadowColor: theme.colors.text }]}>
      {isAidEligible && (
        <View style={[styles.aidBadge, { backgroundColor: '#E91E63' }]}>
          <Heart size={10} color="#fff" fill="#fff" />
          <Text style={styles.aidBadgeText}>MyKasih</Text>
        </View>
      )}
      <View style={[styles.imageArea, { backgroundColor: '#FFFFFF', height: cardWidth * 0.85 }]}>
        {imageUrl ? (
          <Image source={{ uri: imageUrl }} style={styles.productImage} resizeMode="contain" />
        ) : emoji ? (
          <Text style={styles.emoji}>{emoji}</Text>
        ) : (
          <Package size={36} color={theme.colors.primary + '40'} />
        )}
      </View>
      <View style={styles.cardInfo}>
        {categoryName ? (
          <Text numberOfLines={1} style={[typography.small, { color: theme.colors.textTertiary }]}>
            {categoryName}
          </Text>
        ) : null}
        <Text numberOfLines={2} style={[typography.caption, { color: theme.colors.text }]}>
          {name}
        </Text>
        {priceStr ? (
          <Text
            style={[typography.priceSmall, { color: theme.colors.primary, marginTop: spacing.xs }]}
          >
            {priceStr}
          </Text>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: radius.xl,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: '#E5E7EB',
    ...shadows.md,
  },
  aidBadge: {
    position: 'absolute',
    top: spacing.sm,
    left: spacing.sm,
    zIndex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingHorizontal: spacing.sm,
    paddingVertical: 3,
    borderRadius: radius.full,
  },
  aidBadgeText: {
    color: '#fff',
    fontSize: 10,
    fontWeight: '700',
  },
  imageArea: {
    width: '100%',
    alignItems: 'center',
    justifyContent: 'center',
  },
  productImage: {
    width: '80%',
    height: '80%',
  },
  emoji: {
    fontSize: 56,
  },
  cardInfo: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    gap: 2,
    backgroundColor: '#F8F9FA',
  },
});
