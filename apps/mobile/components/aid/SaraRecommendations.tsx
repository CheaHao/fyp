import React, { useCallback, useMemo, useState } from 'react';
import { ActivityIndicator, Alert, FlatList, Text, TouchableOpacity, View } from 'react-native';
import { ShoppingBag, ShoppingCart } from 'lucide-react-native';
import { useAidEligibleSupermarkets, useSaraRecommendations } from '@/hooks/use-aid';
import { useCategories } from '@/hooks/use-categories';
import { useCreateCart, useAddCartItem } from '@/hooks/use-carts';
import { useSupermarkets } from '@/hooks/use-retailers';
import { useTheme } from '@/lib/theme';
import { EmptyState } from '@/components/ui';
import { SaraFilterBar } from './SaraFilterBar';
import { SaraProductCard } from './SaraProductCard';
import { formatPrice } from '@/lib/utils';
import type { SaraBasketFilters, SaraBasketProduct, SaraBasketResponse } from '@/types';

interface SaraRecommendationsProps {
  programId: string;
}

export function SaraRecommendations({ programId }: SaraRecommendationsProps) {
  const theme = useTheme();
  const [filters, setFilters] = useState<Partial<SaraBasketFilters>>({});

  const { data, mutate, isPending, isError, error, reset } = useSaraRecommendations(programId);
  const { data: eligibleData } = useAidEligibleSupermarkets(programId);
  const { data: supermarketsData } = useSupermarkets();
  const { data: categoriesData } = useCategories();
  const createCart = useCreateCart();
  const addCartItem = useAddCartItem();
  const [addingToCart, setAddingToCart] = useState(false);

  const result = data as SaraBasketResponse | undefined;
  const products = result?.products ?? [];

  const supermarkets = useMemo(() => {
    if (result?.supermarkets?.length) return result.supermarkets;
    const eligibleIds = new Set(
      (eligibleData ?? []).filter((item) => item.eligible).map((item) => item.supermarketId),
    );
    return (supermarketsData?.data ?? [])
      .filter((sm) => eligibleIds.has(sm.supermarketId))
      .map((sm) => ({ supermarketId: sm.supermarketId, name: sm.name }));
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
      const now = new Date();
      const cartName = `SARA Basket ${now.toLocaleDateString('en-MY', { day: '2-digit', month: 'short', year: 'numeric' })}`;
      const cart = await createCart.mutateAsync({ name: cartName });
      for (const product of products) {
        await addCartItem.mutateAsync({
          cartId: cart.cartId,
          productId: product.productId,
          quantity: 1,
        });
      }
      Alert.alert(
        'Cart created',
        `"${cartName}" with ${products.length} items has been added to your carts.`,
      );
    } catch (err) {
      Alert.alert('Error', 'Failed to create cart. Please try again.');
      if (__DEV__) console.error('[SaraRecommendations] add to cart error:', err);
    } finally {
      setAddingToCart(false);
    }
  }, [products, createCart, addCartItem]);

  const renderItem = useCallback(
    ({ item }: { item: SaraBasketProduct }) => <SaraProductCard product={item} />,
    [],
  );

  const keyExtractor = useCallback((item: SaraBasketProduct) => item.productId, []);

  // ─── Basket summary header ────────────────────────────────────────────

  const basketHeader =
    result && products.length > 0 ? (
      <View className="flex-row items-center justify-between px-3 py-3 rounded-xl bg-primary-500/10 mb-3">
        <View>
          <Text className="text-[14px] leading-[19px] font-semibold text-primary-600 dark:text-primary-400">
            Your Basket
          </Text>
          <Text className="text-[12px] leading-[16px] text-gray-500 dark:text-gray-400 mt-[2px]">
            {products.length} item{products.length !== 1 ? 's' : ''} selected
          </Text>
        </View>
        <View className="items-end">
          <Text className="text-[18px] leading-[24px] font-bold text-primary-600 dark:text-primary-400">
            {formatPrice(result.totalCost)} / {formatPrice(result.budget)}
          </Text>
          <Text className="text-[12px] leading-[16px] text-emerald-600 dark:text-emerald-400">
            {formatPrice(result.remainingBudget)} remaining
          </Text>
        </View>
      </View>
    ) : null;

  // ─── Render ───────────────────────────────────────────────────────────

  return (
    <View className="mt-4">
      {/* Section header */}
      <View className="flex-row items-center gap-2 mb-1">
        <ShoppingBag size={18} color={theme.colors.primary} />
        <Text className="text-lg leading-6 font-semibold text-gray-900 dark:text-gray-50">
          Smart Basket Builder
        </Text>
      </View>
      <Text className="text-[13px] leading-[18px] text-gray-500 dark:text-gray-400 mb-2">
        Set all filters below, then tap "Get Recommendations" to build your basket
      </Text>

      {/* Filters + submit button */}
      <SaraFilterBar
        filters={filters}
        supermarkets={supermarkets}
        categories={categoriesData?.data ?? []}
        onFiltersChange={handleFiltersChange}
        onSubmit={handleSubmit}
        isPending={isPending}
      />

      {/* Content */}
      {isPending ? (
        <View className="items-center justify-center py-10">
          <ActivityIndicator size="large" color={theme.colors.primary} />
          <Text className="text-[13px] text-gray-400 dark:text-gray-500 mt-3">
            Finding the best products for your budget…
          </Text>
        </View>
      ) : isError ? (
        <View className="mt-4">
          <EmptyState
            title="Something went wrong"
            description={
              (error as any)?.message
                ? `${(error as any).message}`
                : 'Unable to load recommendations. Tap to retry.'
            }
            action={
              <Text
                onPress={() => reset()}
                className="text-primary-500 dark:text-primary-400 font-semibold"
              >
                Retry
              </Text>
            }
          />
        </View>
      ) : result ? (
        products.length === 0 ? (
          <View className="mt-4">
            <EmptyState
              icon={<ShoppingBag size={32} color={theme.colors.textTertiary} />}
              title="No products found"
              description="No SARA-eligible products match your filters at this supermarket. Try adjusting your budget or cooking style."
            />
          </View>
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
            <TouchableOpacity
              onPress={handleAddAllToCart}
              disabled={addingToCart}
              activeOpacity={0.8}
              className="mt-4"
            >
              <View
                className={`flex-row items-center justify-center gap-2 py-3 rounded-xl ${
                  addingToCart ? 'bg-gray-200 dark:bg-slate-700' : 'bg-emerald-500'
                }`}
              >
                <ShoppingCart size={18} color={addingToCart ? '#9CA3AF' : '#FFFFFF'} />
                <Text
                  className={`text-[15px] font-semibold ${
                    addingToCart ? 'text-gray-400 dark:text-gray-500' : 'text-white'
                  }`}
                >
                  {addingToCart ? 'Adding to cart…' : 'Add All to New Cart'}
                </Text>
              </View>
            </TouchableOpacity>
          </View>
        )
      ) : (
        <View className="items-center py-8 mt-4">
          <ShoppingBag size={36} color={theme.colors.textTertiary} />
          <Text className="text-[14px] leading-[19px] text-gray-400 dark:text-gray-500 mt-3 text-center px-6">
            Set your budget, cooking style, supermarket, dietary needs, and priority — then tap "Get
            Recommendations"
          </Text>
        </View>
      )}
    </View>
  );
}
