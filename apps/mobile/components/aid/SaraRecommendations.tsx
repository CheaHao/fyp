import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Alert, FlatList, Text, View } from 'react-native';
import { ShoppingBag } from 'lucide-react-native';
import { useAidEligibleSupermarkets, useSaraRecommendations } from '@/hooks/use-aid';
import { useCategories } from '@/hooks/use-categories';
import { useEnsureCart, useAddCartItem } from '@/hooks/use-carts';
import { useSupermarkets } from '@/hooks/use-retailers';
import { usePreferences } from '@/hooks/use-preferences';
import { useTheme } from '@/lib/theme';
import { Card, Button, EmptyState } from '@/components/ui';
import { SaraFilterBar } from './SaraFilterBar';
import { SaraProductCard } from './SaraProductCard';
import { formatPrice } from '@/lib/utils';
import type { SaraBasketFilters, SaraBasketProduct, SaraBasketResponse, DietaryTag } from '@/types';

interface SaraRecommendationsProps {
  programId: string;
}

export function SaraRecommendations({ programId }: SaraRecommendationsProps) {
  const theme = useTheme();
  const [filters, setFilters] = useState<Partial<SaraBasketFilters>>({});
  const prefsApplied = useRef(false);

  const { data: preferences } = usePreferences();
  const { data, mutate, isPending, isError, error, reset } = useSaraRecommendations(programId);
  const { data: eligibleData } = useAidEligibleSupermarkets(programId);
  const { data: supermarketsData } = useSupermarkets();
  const { data: categoriesData } = useCategories();
  const ensureCart = useEnsureCart();
  const addCartItem = useAddCartItem();
  const [addingToCart, setAddingToCart] = useState(false);

  // Pre-select dietary tags from user preferences
  useEffect(() => {
    if (prefsApplied.current || !preferences) return;
    const dietaryPrefs = (preferences.dietaryPreferences as DietaryTag[]) ?? [];
    if (dietaryPrefs.length > 0) {
      setFilters((prev) => ({ ...prev, dietaryTags: dietaryPrefs }));
    }
    prefsApplied.current = true;
  }, [preferences]);

  const result = data as SaraBasketResponse | undefined;
  const products = result?.products ?? [];

  const supermarkets = useMemo(() => {
    if (result?.supermarkets?.length) return result.supermarkets;
    const eligibleIds = new Set(
      (eligibleData ?? []).filter((item) => item.eligible).map((item) => item.supermarketId),
    );
    return (supermarketsData?.data ?? [])
      .filter((item) => eligibleIds.has(item.supermarketId))
      .map((item) => ({ supermarketId: item.supermarketId, name: item.name }));
  }, [result?.supermarkets, eligibleData, supermarketsData?.data]);

  const handleFiltersChange = useCallback((next: Partial<SaraBasketFilters>) => {
    setFilters(next);
  }, []);

  const handleSubmit = useCallback(
    (complete: SaraBasketFilters) => {
      mutate(complete, {
        onError: (err) => {
          if (__DEV__) console.error('[SaraRecommendations] mutation error:', err);
        },
      });
    },
    [mutate],
  );

  const handleAddAllToCart = useCallback(async () => {
    if (!products.length) return;
    setAddingToCart(true);
    try {
      const cart = await ensureCart.mutateAsync();
      for (const product of products) {
        await addCartItem.mutateAsync({
          cartId: cart.cartId,
          productId: product.productId,
          quantity: 1,
        });
      }
      Alert.alert('Added to Cart', `${products.length} items have been added to your cart.`);
    } catch (err) {
      Alert.alert('Error', 'Failed to add items to cart. Please try again.');
      if (__DEV__) console.error('[SaraRecommendations] add to cart error:', err);
    } finally {
      setAddingToCart(false);
    }
  }, [products, ensureCart, addCartItem]);

  const renderItem = useCallback(
    ({ item }: { item: SaraBasketProduct }) => <SaraProductCard product={item} />,
    [],
  );

  const keyExtractor = useCallback((item: SaraBasketProduct) => item.productId, []);

  const basketHeader =
    result && products.length > 0 ? (
      <View className="mb-3 rounded-2xl bg-primary-500/10 px-4 py-4">
        <View className="flex-row items-start justify-between gap-3">
          <View className="flex-1">
            <Text className="text-[14px] font-semibold text-primary-600 dark:text-primary-400">
              Suggested basket
            </Text>
            <Text className="mt-1 text-[12px] leading-[17px] text-gray-500 dark:text-gray-400">
              {products.length} item{products.length !== 1 ? 's' : ''} selected
            </Text>
          </View>
          <View className="items-end">
            <Text className="text-[18px] font-bold text-primary-600 dark:text-primary-400">
              {formatPrice(result.totalCost)}
            </Text>
            <Text className="mt-1 text-[12px] text-emerald-600 dark:text-emerald-400">
              {formatPrice(result.remainingBudget)} left from {formatPrice(result.budget)}
            </Text>
          </View>
        </View>
      </View>
    ) : null;

  return (
    <View className="mt-4">
      <Card elevated style={{ backgroundColor: theme.colors.surface }}>
        <View className="flex-row items-start justify-between gap-4">
          <View className="flex-1">
            <View className="self-start rounded-full bg-primary-500/10 px-3 py-1.5">
              <Text className="text-[11px] font-semibold uppercase tracking-[0.4px] text-primary-600 dark:text-primary-400">
                Basket Planner
              </Text>
            </View>
            <Text className="mt-3 text-lg font-semibold text-gray-900 dark:text-gray-50">
              Smart Basket Builder
            </Text>
            <Text className="mt-2 text-[13px] leading-[18px] text-gray-500 dark:text-gray-400">
              Choose your budget, supermarket, and priority first. Add dietary or category filters
              if you want a more tailored basket.
            </Text>
          </View>
          <View className="h-12 w-12 items-center justify-center rounded-2xl bg-primary-500/10">
            <ShoppingBag size={20} color={theme.colors.primary} />
          </View>
        </View>

        <SaraFilterBar
          filters={filters}
          supermarkets={supermarkets}
          categories={categoriesData?.data ?? []}
          onFiltersChange={handleFiltersChange}
          onSubmit={handleSubmit}
          isPending={isPending}
        />
        {isPending ? (
          <View className="items-center justify-center py-10">
            <ActivityIndicator size="large" color={theme.colors.primary} />
            <Text className="mt-3 text-[13px] text-gray-400 dark:text-gray-500">
              Finding the best products for your budget...
            </Text>
          </View>
        ) : isError ? (
          <EmptyState
            title="Something went wrong"
            description={
              (error as { message?: string } | undefined)?.message
                ? `${(error as { message?: string }).message}`
                : 'Unable to load recommendations. Tap to retry.'
            }
            action={
              <Text
                onPress={() => reset()}
                className="font-semibold text-primary-500 dark:text-primary-400"
              >
                Retry
              </Text>
            }
          />
        ) : result ? (
          products.length === 0 ? (
            <EmptyState
              icon={<ShoppingBag size={32} color={theme.colors.textTertiary} />}
              title="No products found"
              description="No SARA-eligible products match these filters right now. Try widening your supermarket or category selection."
            />
          ) : (
            <View className="mt-4">
              {basketHeader}
              <FlatList
                data={products}
                renderItem={renderItem}
                keyExtractor={keyExtractor}
                scrollEnabled={false}
                contentContainerStyle={{ paddingTop: 4 }}
              />
              <Button
                title="Add All to New Cart"
                onPress={handleAddAllToCart}
                loading={addingToCart}
                disabled={addingToCart}
                fullWidth
                style={{ marginTop: 4 }}
              />
            </View>
          )
        ) : (
          <View className="mt-4 rounded-2xl border border-dashed border-gray-200 px-5 py-6 dark:border-slate-700">
            <Text className="text-center text-[13px] leading-[18px] text-gray-500 dark:text-gray-400">
              Your recommended basket will appear here after you run the builder.
            </Text>
          </View>
        )}
      </Card>
    </View>
  );
}
