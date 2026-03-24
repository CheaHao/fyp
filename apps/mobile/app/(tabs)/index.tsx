import React, { useMemo, useRef, useState, useCallback, useEffect } from 'react';
import {
  View,
  Text,
  ScrollView,
  FlatList,
  TouchableOpacity,
  RefreshControl,
  Image,
  Dimensions,
} from 'react-native';
import { useRouter } from 'expo-router';
import { Bell, ChevronRight, Heart, ShoppingCart } from 'lucide-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useTheme, spacing, radius, shadows } from '@/lib/theme';
import { useCategories } from '@/hooks/use-categories';
import { useSpending } from '@/hooks/use-spending';
import { useFeaturedProducts } from '@/hooks/use-search';
import { SearchBar, Skeleton } from '@/components/ui';
import { formatPrice } from '@/lib/utils';
import type { Category } from '@/types';

const SCREEN_WIDTH = Dimensions.get('window').width;
const CARD_WIDTH = SCREEN_WIDTH * 0.76;
const CARD_GAP = 14;
const CAROUSEL_HORIZONTAL_PADDING = (SCREEN_WIDTH - CARD_WIDTH) / 2;
const CAROUSEL_REPEAT_COUNT = 3;
const CATEGORY_GROUP_GAP = spacing.md;
const CATEGORY_ROW_GAP = spacing.sm;
// @ts-ignore - local asset
const logo = require('@/assets/valuetrack.jpg');

interface RecentItem {
  id: string;
  name: string;
  price: string;
  productId?: string;
  imageUrl?: string | null;
  emoji: string;
  categoryName?: string | null;
  isAidEligible?: boolean;
}

const DEFAULT_RECENT_ITEMS: RecentItem[] = [
  { id: 'default-1', name: 'White Rice 5kg', price: '12.90', emoji: '🍚' },
  { id: 'default-2', name: 'Fresh Milk 1L', price: '6.50', emoji: '🥛' },
  { id: 'default-3', name: 'Cooking Oil 1kg', price: '7.80', emoji: '🫒' },
  { id: 'default-4', name: 'White Bread', price: '3.20', emoji: '🍞' },
  { id: 'default-5', name: 'Eggs (10pcs)', price: '8.90', emoji: '🥚' },
];

const AUTO_SCROLL_INTERVAL = 3000;

function CarouselDots({
  count,
  activeIndex,
  color,
}: {
  count: number;
  activeIndex: number;
  color: string;
}) {
  return (
    <View className="flex-row justify-center items-center gap-1">
      {Array.from({ length: count }).map((_, i) => (
        <View
          key={i}
          className="w-[7px] h-[7px] rounded-full"
          style={{ backgroundColor: i === activeIndex ? color : color + '30' }}
        />
      ))}
    </View>
  );
}

function LoadingCategories() {
  const theme = useTheme();

  return (
    <View style={styles.categoryGroups}>
      {Array.from({ length: 3 }).map((_, i) => (
        <View
          key={i}
          style={[
            styles.categoryGroup,
            {
              backgroundColor: theme.colors.background,
              borderColor: theme.colors.border,
            },
          ]}
        >
          <View style={styles.categoryGroupHeader}>
            <View
              style={[
                styles.categoryGroupBadge,
                { backgroundColor: theme.colors.primary + '12' },
              ]}
            >
              <Skeleton width={16} height={16} borderRadius={999} />
            </View>
            <View style={styles.categoryGroupHeaderText}>
              <Skeleton width={92} height={12} />
            </View>
          </View>

          <View style={styles.categoryGroupList}>
            {Array.from({ length: 2 }).map((__, index) => (
              <View key={index} style={styles.categoryCard}>
                <View style={styles.categoryRowBody}>
                  <Skeleton width="74%" height={15} />
                  <Skeleton width="52%" height={11} />
                </View>
                <Skeleton width={16} height={16} borderRadius={999} />
              </View>
            ))}
          </View>
        </View>
      ))}
    </View>
  );
}

function CategoryItem({ item, onPress }: { item: Category; onPress: () => void }) {
  const theme = useTheme();

  return (
    <TouchableOpacity
      onPress={onPress}
      activeOpacity={0.78}
      accessibilityLabel={`Open ${item.categoryName}`}
      accessibilityRole="button"
      style={[
        styles.categoryCard,
        {
          backgroundColor: theme.colors.background,
          borderColor: theme.colors.border,
          shadowColor: theme.colors.text,
        },
      ]}
    >
      <View style={styles.categoryRowBody}>
        <Text numberOfLines={1} style={[styles.categoryTitle, { color: theme.colors.text }]}>
          {item.categoryName}
        </Text>
        <Text numberOfLines={1} style={[styles.categorySubtitle, { color: theme.colors.textSecondary }]}>
          {item.parentName ?? 'Tap to explore'}
        </Text>
      </View>

      <View style={[styles.categoryRowArrow, { backgroundColor: theme.colors.primary + '12' }]}>
        <ChevronRight size={14} color={theme.colors.primary} />
      </View>
    </TouchableOpacity>
  );
}

// Map common product keywords to emoji for visual placeholders
const PRODUCT_EMOJI: Record<string, string> = {
  rice: '🍚',
  milk: '🥛',
  oil: '🫒',
  bread: '🍞',
  egg: '🥚',
  chicken: '🍗',
  fish: '🐟',
  sugar: '🧂',
  flour: '🌾',
  noodle: '🍜',
  butter: '🧈',
  cheese: '🧀',
  coffee: '☕',
  tea: '🍵',
  juice: '🧃',
  water: '💧',
  soap: '🧼',
  fruit: '🍎',
  vegetable: '🥦',
  meat: '🥩',
};

function getProductEmoji(name: string): string {
  const lower = name.toLowerCase();
  for (const [key, emoji] of Object.entries(PRODUCT_EMOJI)) {
    if (lower.includes(key)) return emoji;
  }
  return '📦';
}

function RecentPurchaseCard({
  item,
  isActive,
  onPress,
}: {
  item: RecentItem;
  isActive: boolean;
  onPress: () => void;
}) {
  const theme = useTheme();
  const priceText = item.price ? formatPrice(item.price) : null;

  return (
    <TouchableOpacity
      activeOpacity={0.85}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`Open ${item.name}`}
      style={[
        styles.recentCard,
        {
          backgroundColor: theme.colors.background,
          borderColor: isActive ? theme.colors.primary + '35' : theme.colors.border,
          shadowColor: theme.colors.text,
          transform: [{ scale: isActive ? 1 : 0.98 }],
        },
      ]}
    >
      <View
        style={[
          styles.recentCardAccent,
          {
            backgroundColor: theme.colors.primary + '12',
          },
        ]}
      />

      <View style={styles.recentCardHeader}>
        <View
          style={[
            styles.recentCardTag,
            {
              backgroundColor: theme.colors.primary + '14',
            },
          ]}
        >
          <Text style={[styles.recentCardTagText, { color: theme.colors.primary }]}>
            Recent buy
          </Text>
        </View>

        <Text style={[styles.recentCardHint, { color: theme.colors.textSecondary }]}>
          Tap to reopen
        </Text>
      </View>

      <View
        style={[
          styles.recentCardVisual,
          {
            backgroundColor: theme.colors.primary + '08',
          },
        ]}
      >
        {item.isAidEligible ? (
          <View style={styles.recentAidBadge}>
            <Heart size={10} color="#fff" fill="#fff" />
            <Text style={styles.recentAidBadgeText}>MyKasih</Text>
          </View>
        ) : null}

        {item.imageUrl ? (
          <Image
            source={{ uri: item.imageUrl }}
            resizeMode="contain"
            style={styles.recentCardImage}
          />
        ) : (
          <Text style={styles.recentCardEmoji}>{item.emoji}</Text>
        )}
      </View>

      <View style={styles.recentCardBody}>
        <View style={styles.recentCardTitleRow}>
          <Text
            numberOfLines={2}
            style={[styles.recentCardTitle, { color: theme.colors.text }]}
          >
            {item.name}
          </Text>

          <View
            style={[
              styles.recentCardArrow,
              {
                backgroundColor: theme.colors.primary + '14',
              },
            ]}
          >
            <ChevronRight size={14} color={theme.colors.primary} />
          </View>
        </View>

        <View style={styles.recentCardMetaRow}>
          {item.categoryName ? (
            <View
              style={[
                styles.recentCardCategory,
                {
                  backgroundColor: theme.colors.surfaceHover,
                },
              ]}
            >
              <Text
                numberOfLines={1}
                style={[styles.recentCardCategoryText, { color: theme.colors.textSecondary }]}
              >
                {item.categoryName}
              </Text>
            </View>
          ) : (
            <View />
          )}

          {priceText ? (
            <Text style={[styles.recentCardPrice, { color: theme.colors.primary }]}>
              {priceText}
            </Text>
          ) : null}
        </View>
      </View>
    </TouchableOpacity>
  );
}

export default function HomeScreen() {
  const theme = useTheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const {
    data: categoriesData,
    isLoading: categoriesLoading,
    refetch: refetchCategories,
  } = useCategories();
  const { data: spendingData, refetch: refetchSpending } = useSpending({ limit: 5 });
  const { data: featuredData, refetch: refetchFeatured } = useFeaturedProducts(10);
  const [refreshing, setRefreshing] = React.useState(false);
  const [carouselIndex, setCarouselIndex] = useState(0);
  const carouselRef = useRef<FlatList<RecentItem>>(null);
  const autoScrollTimer = useRef<ReturnType<typeof setInterval> | null>(null);
  const userInteracted = useRef(false);
  const onViewableItemsChanged = useRef(({ viewableItems }: any) => {
    if (viewableItems.length > 0) setCarouselIndex(viewableItems[0].index ?? 0);
  }).current;
  const viewabilityConfig = useRef({ viewAreaCoveragePercentThreshold: 50 }).current;

  const categories = categoriesData?.data ?? [];
  const categoryGroups = useMemo(() => {
    const sorted = [...categories].sort((a, b) => a.categoryName.localeCompare(b.categoryName));
    const grouped = new Map<string, Category[]>();

    for (const category of sorted) {
      const rawLetter = category.categoryName.trim().charAt(0).toUpperCase();
      const letter = rawLetter >= 'A' && rawLetter <= 'Z' ? rawLetter : '#';
      const existing = grouped.get(letter);
      if (existing) {
        existing.push(category);
      } else {
        grouped.set(letter, [category]);
      }
    }

    const orderKey = (letter: string) => (letter === '#' ? 'ZZ' : letter);
    return Array.from(grouped.entries())
      .sort(([a], [b]) => orderKey(a).localeCompare(orderKey(b)))
      .map(([letter, items]) => ({ letter, items }));
  }, [categories]);

  const recentItems: RecentItem[] = useMemo(() => {
    const transactions = spendingData?.data ?? [];
    const items: RecentItem[] = [];
    for (const tx of transactions) {
      if (tx.items) {
        for (const item of tx.items) {
          items.push({
            id: item.spendingItemId,
            name: item.product?.name ?? 'Product',
            price: Number(item.unitPrice).toFixed(2),
            productId: item.productId,
            imageUrl: item.product?.imageUrl ?? null,
            emoji: getProductEmoji(item.product?.name ?? ''),
            categoryName: item.product?.categoryName ?? null,
            isAidEligible: item.product?.isAidEligible ?? false,
          });
          if (items.length >= 5) return items;
        }
      }
    }
    if (items.length > 0) return items;

    const categoryMap = new Map(categories.map((c) => [c.categoryId, c.categoryName]));
    const featured = (featuredData?.data ?? []).filter((p) => p.imageUrl);
    if (featured.length > 0) {
      return featured.slice(0, 5).map((p) => ({
        id: p.productId,
        name: p.name,
        price: p.cheapestPrice != null ? String(p.cheapestPrice) : '',
        productId: p.productId,
        imageUrl: p.imageUrl,
        emoji: getProductEmoji(p.name),
        categoryName:
          p.categoryName ?? (p.categoryId ? (categoryMap.get(p.categoryId) ?? null) : null),
        isAidEligible: p.isAidEligible,
      }));
    }

    return DEFAULT_RECENT_ITEMS;
  }, [spendingData, featuredData, categories]);

  const carouselItems = useMemo(() => {
    if (recentItems.length <= 1) return recentItems;
    return Array.from({ length: CAROUSEL_REPEAT_COUNT }, () => recentItems).flat();
  }, [recentItems]);

  const carouselInterval = CARD_WIDTH + CARD_GAP;
  const carouselBaseCount = recentItems.length;
  const carouselStartIndex = carouselBaseCount > 1 ? carouselBaseCount : 0;

  useEffect(() => {
    if (carouselBaseCount <= 1) return;

    const offset = carouselStartIndex * carouselInterval;
    carouselRef.current?.scrollToOffset({ offset, animated: false });
    setCarouselIndex(carouselStartIndex);
  }, [carouselBaseCount, carouselInterval, carouselStartIndex]);

  useEffect(() => {
    if (carouselBaseCount <= 1 || carouselItems.length <= 1) return;

    autoScrollTimer.current = setInterval(() => {
      if (userInteracted.current) {
        userInteracted.current = false;
        return;
      }

      const nextIndex = carouselIndex + 1;
      if (nextIndex >= carouselItems.length) {
        const resetIndex = carouselIndex - carouselBaseCount;
        carouselRef.current?.scrollToOffset({
          offset: resetIndex * carouselInterval,
          animated: false,
        });
        setCarouselIndex(resetIndex);
        return;
      }

      carouselRef.current?.scrollToOffset({
        offset: nextIndex * carouselInterval,
        animated: true,
      });
      setCarouselIndex(nextIndex);
    }, AUTO_SCROLL_INTERVAL);

    return () => {
      if (autoScrollTimer.current) clearInterval(autoScrollTimer.current);
    };
  }, [carouselIndex, carouselBaseCount, carouselInterval, carouselItems.length]);

  const onRefresh = async () => {
    setRefreshing(true);
    await Promise.all([refetchCategories(), refetchSpending(), refetchFeatured()]);
    setRefreshing(false);
  };

  const handleSearch = useCallback(() => {
    router.push('/search');
  }, [router]);

  const handleCategoryPress = useCallback(
    (cat: Category) => {
      router.push({
        pathname: '/search',
        params: { categoryId: cat.categoryId, categoryName: cat.categoryName },
      });
    },
    [router],
  );

  const renderCarouselItem = useCallback(
    ({ item, index }: { item: RecentItem; index: number }) => (
      <RecentPurchaseCard
        item={item}
        isActive={index === carouselIndex}
        onPress={() => {
          if (item.productId) {
            router.push(`/product/${item.productId}`);
          } else {
            router.push('/search');
          }
        }}
      />
    ),
    [carouselBaseCount, carouselIndex, router],
  );

  return (
    <View className="flex-1 bg-white dark:bg-slate-950">
      <View
        className="flex-row items-center justify-between px-6 pb-3 border-b border-gray-200 dark:border-slate-700 bg-white dark:bg-slate-950"
        style={{ paddingTop: insets.top + 8 }}
      >
        <Image source={logo} className="w-[150px] h-[44px]" resizeMode="contain" />
        <View className="flex-row items-center gap-2">
          <TouchableOpacity
            onPress={() => router.push('/carts')}
            hitSlop={8}
            className="w-10 h-10 rounded-full items-center justify-center bg-gray-50 dark:bg-slate-800"
            accessibilityRole="button"
            accessibilityLabel="Open carts"
          >
            <ShoppingCart size={20} color={theme.colors.text} />
          </TouchableOpacity>
          <TouchableOpacity
            onPress={() => router.push('/notifications')}
            hitSlop={8}
            className="w-10 h-10 rounded-full items-center justify-center bg-gray-50 dark:bg-slate-800"
            accessibilityRole="button"
            accessibilityLabel="Open notifications"
          >
            <Bell size={22} color={theme.colors.text} />
          </TouchableOpacity>
        </View>
      </View>

      <ScrollView
        className="flex-1"
        contentContainerStyle={{ paddingBottom: 48 }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
      >
        <View className="px-6 pt-4 mb-3">
          <TouchableOpacity activeOpacity={0.7} onPress={handleSearch}>
            <View pointerEvents="none">
              <SearchBar value="" onChangeText={() => {}} placeholder="Search products..." />
            </View>
          </TouchableOpacity>
        </View>

        <View className="mt-5 px-6">
          <View
            style={[
              styles.recentSection,
              {
                backgroundColor: theme.colors.surface,
                borderColor: theme.colors.border,
                shadowColor: theme.colors.text,
              },
            ]}
          >
            <View
              style={[
                styles.recentBackdropOrbTop,
                { backgroundColor: theme.colors.primary + '10' },
              ]}
            />
            <View
              style={[
                styles.recentBackdropOrbBottom,
                { backgroundColor: theme.colors.primary + '08' },
              ]}
            />

            <View style={styles.recentSectionHeader}>
              <View style={styles.recentSectionHeaderText}>
                <View
                  style={[
                    styles.recentSectionBadge,
                    { backgroundColor: theme.colors.primary + '14' },
                  ]}
                >
                  <Text style={[styles.recentSectionBadgeText, { color: theme.colors.primary }]}>
                    Recently bought
                  </Text>
                </View>
                <Text style={[styles.recentSectionTitle, { color: theme.colors.text }]}>
                  Jump back into your last basket
                </Text>
                <Text
                  style={[
                    styles.recentSectionDescription,
                    { color: theme.colors.textSecondary },
                  ]}
                >
                  {recentItems.length} products ready to reopen
                </Text>
              </View>

              <View
                style={[
                  styles.recentCountPill,
                  {
                    backgroundColor: theme.colors.background,
                    borderColor: theme.colors.border,
                  },
                ]}
              >
                <Text style={[styles.recentCountValue, { color: theme.colors.text }]}>
                  {recentItems.length}
                </Text>
                <Text style={[styles.recentCountLabel, { color: theme.colors.textSecondary }]}>
                  items
                </Text>
              </View>
            </View>

            <FlatList
              ref={carouselRef}
              data={carouselItems}
              keyExtractor={(item, index) => `${item.id}-${index}`}
              renderItem={renderCarouselItem}
              horizontal
              pagingEnabled={false}
              snapToInterval={carouselInterval}
              decelerationRate="fast"
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={{
                paddingHorizontal: CAROUSEL_HORIZONTAL_PADDING,
                paddingVertical: 6,
                gap: CARD_GAP,
              }}
              onViewableItemsChanged={onViewableItemsChanged}
              viewabilityConfig={viewabilityConfig}
              onScrollBeginDrag={() => {
                userInteracted.current = true;
              }}
            />

            <View style={styles.recentFooter}>
              <Text style={[styles.recentFooterText, { color: theme.colors.textSecondary }]}>
                Swipe to browse
              </Text>
              <CarouselDots
                count={recentItems.length}
                activeIndex={carouselBaseCount > 0 ? carouselIndex % carouselBaseCount : 0}
                color={theme.colors.primary}
              />
            </View>
          </View>
        </View>

        <View className="px-6 mt-8">
          <View
            style={[
              styles.categorySection,
              {
                backgroundColor: theme.colors.surface,
                borderColor: theme.colors.border,
                shadowColor: theme.colors.text,
              },
            ]}
          >
            <View style={styles.sectionHeader}>
              <View style={styles.sectionHeaderText}>
                <Text style={[styles.sectionTitle, { color: theme.colors.text }]}>Categories</Text>
                <Text style={[styles.sectionDescription, { color: theme.colors.textSecondary }]}>
                  {categoryGroups.length > 0
                    ? `${categories.length} categories grouped by letter`
                    : 'Browse by category'}
                </Text>
              </View>

              <TouchableOpacity
                onPress={handleSearch}
                activeOpacity={0.8}
                style={[
                  styles.sectionAction,
                  {
                    backgroundColor: theme.colors.primary + '12',
                    borderColor: theme.colors.primary + '20',
                  },
                ]}
              >
                <Text style={[styles.sectionActionLabel, { color: theme.colors.primary }]}>View all</Text>
                <ChevronRight size={14} color={theme.colors.primary} />
              </TouchableOpacity>
            </View>

            {categoriesLoading ? (
              <LoadingCategories />
            ) : categoryGroups.length > 0 ? (
              <View style={styles.categoryGroups}>
                {categoryGroups.map((group) => (
                  <View
                    key={group.letter}
                    style={[
                      styles.categoryGroup,
                      {
                        backgroundColor: theme.colors.background,
                        borderColor: theme.colors.border,
                      },
                    ]}
                  >
                    <View style={styles.categoryGroupHeader}>
                      <View
                        style={[
                          styles.categoryGroupBadge,
                          { backgroundColor: theme.colors.primary + '12' },
                        ]}
                      >
                        <Text style={[styles.categoryGroupBadgeText, { color: theme.colors.primary }]}>
                          {group.letter}
                        </Text>
                      </View>
                      <View style={styles.categoryGroupHeaderText}>
                        <Text
                          style={[
                            styles.categoryGroupSubtitle,
                            { color: theme.colors.textSecondary },
                          ]}
                        >
                          {group.items.length} categories
                        </Text>
                      </View>
                    </View>

                    <View style={styles.categoryGroupList}>
                      {group.items.map((cat) => (
                        <CategoryItem
                          key={cat.categoryId}
                          item={cat}
                          onPress={() => handleCategoryPress(cat)}
                        />
                      ))}
                    </View>
                  </View>
                ))}
              </View>
            ) : (
              <View style={styles.categoryEmptyState}>
                <Text style={[styles.categoryEmptyTitle, { color: theme.colors.text }]}>
                  No categories available yet
                </Text>
                <Text
                  style={[styles.categoryEmptyDescription, { color: theme.colors.textSecondary }]}
                >
                  Pull to refresh or check back after the next sync.
                </Text>
              </View>
            )}
          </View>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = {
  categorySection: {
    position: 'relative' as const,
    overflow: 'hidden' as const,
    borderWidth: 1,
    borderRadius: 28,
    padding: spacing.lg,
    gap: spacing.md,
    ...shadows.lg,
  },
  categoryGroups: {
    gap: CATEGORY_GROUP_GAP,
  },
  sectionHeader: {
    flexDirection: 'row' as const,
    alignItems: 'flex-start' as const,
    justifyContent: 'space-between' as const,
    gap: spacing.md,
  },
  sectionHeaderText: {
    gap: 4,
    flex: 1,
  },
  sectionTitle: {
    fontSize: 22,
    lineHeight: 28,
    fontWeight: '700' as const,
  },
  sectionDescription: {
    fontSize: 13,
    lineHeight: 18,
  },
  sectionAction: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: 6,
    borderWidth: 1,
    borderRadius: radius.full,
    paddingHorizontal: spacing.md,
    paddingVertical: 10,
    alignSelf: 'flex-start' as const,
  },
  sectionActionLabel: {
    fontSize: 13,
    lineHeight: 18,
    fontWeight: '600' as const,
  },
  categoryGroup: {
    borderWidth: 1,
    borderRadius: 24,
    padding: spacing.md,
    gap: spacing.md,
  },
  categoryGroupHeader: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: spacing.sm,
  },
  categoryGroupBadge: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
  },
  categoryGroupBadgeText: {
    fontSize: 15,
    lineHeight: 18,
    fontWeight: '800' as const,
  },
  categoryGroupHeaderText: {
    flex: 1,
    gap: 2,
  },
  categoryGroupSubtitle: {
    fontSize: 12,
    lineHeight: 16,
  },
  categoryGroupList: {
    gap: CATEGORY_ROW_GAP,
  },
  categoryCard: {
    width: '100%',
    borderWidth: 1,
    borderRadius: 18,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: spacing.sm,
    overflow: 'hidden' as const,
    ...shadows.sm,
  },
  categoryRowBody: {
    flex: 1,
    gap: 2,
  },
  categoryRowArrow: {
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
  },
  categoryTitle: {
    fontSize: 15,
    lineHeight: 20,
    fontWeight: '700' as const,
  },
  categorySubtitle: {
    fontSize: 12,
    lineHeight: 16,
  },
  categoryEmptyState: {
    paddingVertical: spacing.lg,
    gap: 6,
    alignItems: 'center' as const,
  },
  categoryEmptyTitle: {
    fontSize: 15,
    lineHeight: 20,
    fontWeight: '700' as const,
  },
  categoryEmptyDescription: {
    fontSize: 13,
    lineHeight: 18,
  },
  recentSection: {
    position: 'relative' as const,
    overflow: 'hidden' as const,
    borderWidth: 1,
    borderRadius: 30,
    paddingVertical: spacing.lg,
    paddingTop: spacing.lg,
    gap: spacing.md,
    ...shadows.lg,
  },
  recentBackdropOrbTop: {
    position: 'absolute' as const,
    top: -28,
    right: -16,
    width: 110,
    height: 110,
    borderRadius: 55,
  },
  recentBackdropOrbBottom: {
    position: 'absolute' as const,
    bottom: -34,
    left: -18,
    width: 92,
    height: 92,
    borderRadius: 46,
  },
  recentSectionHeader: {
    flexDirection: 'row' as const,
    alignItems: 'flex-start' as const,
    justifyContent: 'space-between' as const,
    gap: spacing.md,
    paddingHorizontal: spacing.lg,
  },
  recentSectionHeaderText: {
    flex: 1,
    gap: 6,
  },
  recentSectionBadge: {
    alignSelf: 'flex-start' as const,
    paddingHorizontal: spacing.sm,
    paddingVertical: 6,
    borderRadius: radius.full,
  },
  recentSectionBadgeText: {
    fontSize: 11,
    lineHeight: 14,
    fontWeight: '700' as const,
    letterSpacing: 0.3,
    textTransform: 'uppercase' as const,
  },
  recentSectionTitle: {
    fontSize: 20,
    lineHeight: 26,
    fontWeight: '800' as const,
    letterSpacing: -0.2,
  },
  recentSectionDescription: {
    fontSize: 13,
    lineHeight: 18,
  },
  recentCountPill: {
    minWidth: 56,
    borderWidth: 1,
    borderRadius: radius.full,
    paddingHorizontal: spacing.md,
    paddingVertical: 8,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    gap: 1,
  },
  recentCountValue: {
    fontSize: 18,
    lineHeight: 22,
    fontWeight: '800' as const,
  },
  recentCountLabel: {
    fontSize: 11,
    lineHeight: 14,
    fontWeight: '600' as const,
    textTransform: 'uppercase' as const,
    letterSpacing: 0.4,
  },
  recentCard: {
    width: CARD_WIDTH,
    borderWidth: 1,
    borderRadius: 26,
    padding: spacing.md,
    gap: 10,
    overflow: 'hidden' as const,
    ...shadows.md,
  },
  recentCardAccent: {
    position: 'absolute' as const,
    top: 0,
    left: 0,
    right: 0,
    height: 4,
  },
  recentCardHeader: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    justifyContent: 'space-between' as const,
    gap: spacing.sm,
    paddingTop: 2,
  },
  recentCardTag: {
    alignSelf: 'flex-start' as const,
    borderRadius: radius.full,
    paddingHorizontal: spacing.sm,
    paddingVertical: 5,
  },
  recentCardTagText: {
    fontSize: 11,
    lineHeight: 14,
    fontWeight: '700' as const,
    textTransform: 'uppercase' as const,
    letterSpacing: 0.4,
  },
  recentCardHint: {
    fontSize: 12,
    lineHeight: 16,
    fontWeight: '600' as const,
  },
  recentCardVisual: {
    height: 154,
    borderRadius: 22,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    overflow: 'hidden' as const,
    backgroundColor: '#F3F7F2',
  },
  recentAidBadge: {
    position: 'absolute' as const,
    top: spacing.sm,
    left: spacing.sm,
    zIndex: 1,
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: 3,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: radius.full,
    backgroundColor: '#E91E63',
  },
  recentAidBadgeText: {
    color: '#fff',
    fontSize: 10,
    lineHeight: 12,
    fontWeight: '700' as const,
  },
  recentCardImage: {
    width: '74%',
    height: '74%',
  },
  recentCardEmoji: {
    fontSize: 56,
    lineHeight: 60,
  },
  recentCardBody: {
    gap: 10,
  },
  recentCardTitleRow: {
    flexDirection: 'row' as const,
    alignItems: 'flex-start' as const,
    justifyContent: 'space-between' as const,
    gap: spacing.sm,
  },
  recentCardTitle: {
    flex: 1,
    fontSize: 16,
    lineHeight: 22,
    fontWeight: '700' as const,
    letterSpacing: -0.1,
  },
  recentCardArrow: {
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
  },
  recentCardMetaRow: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    justifyContent: 'space-between' as const,
    gap: spacing.sm,
  },
  recentCardCategory: {
    maxWidth: '70%',
    borderRadius: radius.full,
    paddingHorizontal: spacing.sm,
    paddingVertical: 5,
  },
  recentCardCategoryText: {
    fontSize: 11,
    lineHeight: 14,
    fontWeight: '600' as const,
  },
  recentCardPrice: {
    fontSize: 18,
    lineHeight: 22,
    fontWeight: '800' as const,
    letterSpacing: -0.2,
  },
  recentFooter: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    justifyContent: 'space-between' as const,
    gap: spacing.sm,
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.xs,
  },
  recentFooterText: {
    fontSize: 12,
    lineHeight: 16,
    fontWeight: '600' as const,
  },
} as const;
