import React from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  ActivityIndicator,
  TouchableOpacity,
  Dimensions,
} from 'react-native';
import { useLocalSearchParams, useRouter, Stack } from 'expo-router';
import {
  Package,
  TrendingDown,
  TrendingUp,
  Bell,
  ShoppingCart,
  ChevronRight,
} from 'lucide-react-native';
import { useTheme, typography, spacing, radius } from '@/lib/theme';
import { useProduct } from '@/hooks/use-products';
import { useCurrentPrices, useLatestPrediction } from '@/hooks/use-pricing';
import { useProductListings } from '@/hooks/use-retailers';
import { Card, Badge, PriceText, PriceChangeText, EmptyState, Button } from '@/components/ui';
import { formatPrice, formatDate } from '@/lib/utils';

export default function ProductDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const theme = useTheme();
  const router = useRouter();
  const { data: productData, isLoading: productLoading } = useProduct(id);
  const { data: pricesData, isLoading: pricesLoading } = useCurrentPrices({
    productId: id,
    limit: 20,
  });
  const { data: predictionData } = useLatestPrediction(id);

  const product = productData;
  const prices = pricesData?.data ?? [];
  const prediction = predictionData;

  if (productLoading) {
    return (
      <View style={[styles.center, { backgroundColor: theme.colors.background }]}>
        <ActivityIndicator size="large" color={theme.colors.primary} />
      </View>
    );
  }

  if (!product) {
    return <EmptyState title="Product Not Found" description="This product doesn't exist" />;
  }

  const minPrice = prices.length > 0 ? Math.min(...prices.map((p) => parseFloat(p.price))) : null;
  const maxPrice = prices.length > 0 ? Math.max(...prices.map((p) => parseFloat(p.price))) : null;

  return (
    <>
      <Stack.Screen options={{ title: product.name }} />
      <ScrollView
        style={[styles.flex, { backgroundColor: theme.colors.background }]}
        contentContainerStyle={styles.content}
      >
        {/* Product header */}
        <View style={styles.header}>
          <View style={[styles.iconLarge, { backgroundColor: theme.colors.primary + '10' }]}>
            <Package size={40} color={theme.colors.primary} />
          </View>
          <Text style={[typography.h2, { color: theme.colors.text, marginTop: spacing.lg }]}>
            {product.name}
          </Text>
          {product.brand && (
            <Text style={[typography.body, { color: theme.colors.textSecondary }]}>
              {product.brand}
            </Text>
          )}
          <View style={styles.badges}>
            {product.unitLabel && <Badge label={product.unitLabel} />}
          </View>
        </View>

        {/* Price range */}
        {minPrice != null && (
          <Card style={styles.priceCard}>
            <Text style={[typography.captionMedium, { color: theme.colors.textSecondary }]}>
              Current Price Range
            </Text>
            <View style={styles.priceRange}>
              <PriceText amount={minPrice} size="lg" />
              {maxPrice != null && maxPrice !== minPrice && (
                <>
                  <Text
                    style={[
                      typography.body,
                      { color: theme.colors.textTertiary, marginHorizontal: spacing.sm },
                    ]}
                  >
                    –
                  </Text>
                  <PriceText amount={maxPrice} size="lg" />
                </>
              )}
            </View>
            <Text style={[typography.caption, { color: theme.colors.textTertiary }]}>
              Across {prices.length} stores
            </Text>
          </Card>
        )}

        {/* Prediction */}
        {prediction && (
          <Card style={styles.predictionCard}>
            <View style={styles.predictionHeader}>
              {parseFloat(prediction.pctChange) < 0 ? (
                <TrendingDown size={20} color={theme.colors.priceDown} />
              ) : (
                <TrendingUp size={20} color={theme.colors.priceUp} />
              )}
              <Text style={[typography.bodyMedium, { color: theme.colors.text }]}>
                Price Forecast
              </Text>
            </View>
            <Text
              style={[
                typography.body,
                { color: theme.colors.textSecondary, marginTop: spacing.sm },
              ]}
            >
              Expected to{' '}
              <Text
                style={{
                  fontWeight: '600',
                  color:
                    parseFloat(prediction.pctChange) < 0
                      ? theme.colors.priceDown
                      : theme.colors.priceUp,
                }}
              >
                {parseFloat(prediction.pctChange) < 0 ? 'decrease' : 'increase'}
              </Text>{' '}
              to {formatPrice(prediction.yhat)} by {formatDate(prediction.targetDate)}
            </Text>
          </Card>
        )}

        {/* Actions */}
        <View style={styles.actions}>
          <Button
            title="Set Price Alert"
            variant="outline"
            onPress={() => router.push({ pathname: '/alerts/create', params: { productId: id } })}
            fullWidth
          />
        </View>

        {/* Store prices */}
        <Text style={[typography.h3, { color: theme.colors.text, marginBottom: spacing.md }]}>
          Store Prices
        </Text>
        {pricesLoading ? (
          <ActivityIndicator color={theme.colors.primary} />
        ) : prices.length === 0 ? (
          <Text style={[typography.body, { color: theme.colors.textSecondary }]}>
            No current prices available
          </Text>
        ) : (
          prices.map((p) => (
            <Card key={p.currentPriceId} style={styles.storeRow}>
              <View style={styles.storeInfo}>
                <Text style={[typography.bodyMedium, { color: theme.colors.text }]}>
                  {p.supermarketName ?? 'Store'}
                </Text>
              </View>
              <View style={styles.storePrice}>
                <PriceText amount={parseFloat(p.price)} size="sm" />
              </View>
            </Card>
          ))
        )}
      </ScrollView>
    </>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  content: {
    padding: spacing['2xl'],
    gap: spacing.lg,
  },
  header: {
    alignItems: 'center',
    paddingBottom: spacing.lg,
  },
  iconLarge: {
    width: 80,
    height: 80,
    borderRadius: radius.xl,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badges: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginTop: spacing.sm,
  },
  priceCard: {
    padding: spacing.lg,
    alignItems: 'center',
  },
  priceRange: {
    flexDirection: 'row',
    alignItems: 'center',
    marginVertical: spacing.sm,
  },
  predictionCard: {
    padding: spacing.lg,
  },
  predictionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  actions: {
    gap: spacing.sm,
  },
  storeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: spacing.md,
    marginBottom: spacing.sm,
  },
  storeInfo: {
    flex: 1,
  },
  storePrice: {
    alignItems: 'flex-end',
  },
});
