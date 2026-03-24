import React, { useMemo, useRef, useState, useCallback, useEffect } from 'react';
import {
  View,
  Text,
  ScrollView,
  FlatList,
  TouchableOpacity,
  StyleSheet,
  RefreshControl,
  Image,
  Dimensions,
} from 'react-native';

const SCREEN_WIDTH = Dimensions.get('window').width;
const CARD_WIDTH = SCREEN_WIDTH * 0.6;
const CARD_GAP = 12;
const CAROUSEL_HORIZONTAL_PADDING = (SCREEN_WIDTH - CARD_WIDTH) / 2;
import { useRouter } from 'expo-router';
import { Bell } from 'lucide-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme, typography, spacing, radius } from '@/lib/theme';
import { useCategories } from '@/hooks/use-categories';
import { useSpending } from '@/hooks/use-spending';
import { useFeaturedProducts } from '@/hooks/use-search';
import { ProductCard, SearchBar, Skeleton } from '@/components/ui';
import type { Category } from '@/types';

const CATEGORY_CELL_SIZE = (SCREEN_WIDTH - spacing['2xl'] * 2 - spacing.sm * 2) / 3;

// @ts-ignore – local asset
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
    <View style={styles.dotsContainer}>
      {Array.from({ length: count }).map((_, i) => (
        <View
          key={i}
          style={[styles.dot, { backgroundColor: i === activeIndex ? color : color + '30' }]}
        />
      ))}
    </View>
  );
}

function CategoryItem({ item, onPress }: { item: Category; onPress: () => void }) {
  const theme = useTheme();
  return (
    <TouchableOpacity onPress={onPress} activeOpacity={0.7} style={styles.categoryItem}>
      <View
        style={[
          styles.categoryCell,
          { backgroundColor: theme.colors.surface, borderColor: theme.colors.border },
        ]}
      >
        <Text
          numberOfLines={2}
          style={[typography.caption, { color: theme.colors.text, textAlign: 'center' }]}
        >
          {item.categoryName}
        </Text>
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

function LoadingCategories() {
  return (
    <View style={styles.categoryGrid}>
      {[1, 2, 3, 4, 5, 6].map((i) => (
        <View key={i} style={styles.categoryItem}>
          <Skeleton width={CATEGORY_CELL_SIZE} height={CATEGORY_CELL_SIZE} borderRadius={12} />
        </View>
      ))}
    </View>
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

  // Extract product items from recent spending, fallback to featured products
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

    // Fallback: use real products with images and prices from the search API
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

  // Auto-scroll carousel
  useEffect(() => {
    const itemCount = recentItems.length;
    if (itemCount <= 1) return;

    autoScrollTimer.current = setInterval(() => {
      if (userInteracted.current) {
        userInteracted.current = false;
        return;
      }
      const nextIndex = (carouselIndex + 1) % itemCount;
      carouselRef.current?.scrollToOffset({
        offset: nextIndex * (CARD_WIDTH + CARD_GAP),
        animated: true,
      });
    }, AUTO_SCROLL_INTERVAL);

    return () => {
      if (autoScrollTimer.current) clearInterval(autoScrollTimer.current);
    };
  }, [carouselIndex, recentItems.length]);

  const onRefresh = async () => {
    setRefreshing(true);
    await Promise.all([refetchCategories(), refetchSpending(), refetchFeatured()]);
    setRefreshing(false);
  };

  const handleSearch = () => {
    router.push('/search');
  };

  const handleCategoryPress = (cat: Category) => {
    router.push({
      pathname: '/search',
      params: { categoryId: cat.categoryId, categoryName: cat.categoryName },
    });
  };

  const renderCarouselItem = useCallback(
    ({ item }: { item: RecentItem }) => (
      <TouchableOpacity
        activeOpacity={0.7}
        onPress={() => {
          if (item.productId) router.push(`/product/${item.productId}`);
        }}
        style={styles.carouselCardOuter}
      >
        <ProductCard
          cardWidth={CARD_WIDTH}
          imageUrl={item.imageUrl}
          emoji={item.emoji}
          name={item.name}
          categoryName={item.categoryName}
          price={item.price || null}
          isAidEligible={item.isAidEligible}
        />
      </TouchableOpacity>
    ),
    [theme, router],
  );

  return (
    <View style={[styles.flex, { backgroundColor: theme.colors.background }]}>
      {/* Top Navigation Bar */}
      <View
        style={[
          styles.navBar,
          {
            paddingTop: insets.top + spacing.sm,
            backgroundColor: theme.colors.background,
            borderBottomColor: theme.colors.border,
          },
        ]}
      >
        <Image source={logo} style={styles.logo} resizeMode="contain" />
        <TouchableOpacity
          onPress={() => router.push('/notifications')}
          hitSlop={8}
          style={[styles.notifButton, { backgroundColor: theme.colors.surface }]}
        >
          <Bell size={22} color={theme.colors.text} />
        </TouchableOpacity>
      </View>

      <ScrollView
        style={styles.flex}
        contentContainerStyle={styles.scrollContent}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
      >
        {/* Search Bar */}
        <View style={styles.searchContainer}>
          <TouchableOpacity activeOpacity={0.7} onPress={handleSearch}>
            <View pointerEvents="none">
              <SearchBar value="" onChangeText={() => {}} placeholder="Search products..." />
            </View>
          </TouchableOpacity>
        </View>

        {/* Recently Bought — Carousel */}
        <View style={styles.carouselSection}>
          <Text
            style={[
              typography.h3,
              {
                color: theme.colors.text,
                marginBottom: spacing.lg,
                paddingHorizontal: spacing['2xl'],
              },
            ]}
          >
            Recently Bought
          </Text>
          <FlatList
            ref={carouselRef}
            data={recentItems}
            keyExtractor={(item) => item.id}
            renderItem={renderCarouselItem}
            horizontal
            pagingEnabled={false}
            snapToInterval={CARD_WIDTH + CARD_GAP}
            decelerationRate="fast"
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.carouselContent}
            onViewableItemsChanged={onViewableItemsChanged}
            viewabilityConfig={viewabilityConfig}
            onScrollBeginDrag={() => {
              userInteracted.current = true;
            }}
          />
          <CarouselDots
            count={recentItems.length}
            activeIndex={carouselIndex}
            color={theme.colors.primary}
          />
        </View>

        {/* Categories */}
        <View style={styles.categoriesSection}>
          <Text style={[typography.h3, { color: theme.colors.text, marginBottom: spacing.lg }]}>
            Categories
          </Text>
          {categoriesLoading ? (
            <LoadingCategories />
          ) : (
            <View style={styles.categoryGrid}>
              {categories.map((cat) => (
                <CategoryItem
                  key={cat.categoryId}
                  item={cat}
                  onPress={() => handleCategoryPress(cat)}
                />
              ))}
            </View>
          )}
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  navBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing['2xl'],
    paddingBottom: spacing.md,
    borderBottomWidth: 1,
  },
  logo: {
    width: 150,
    height: 44,
  },
  notifButton: {
    width: 40,
    height: 40,
    borderRadius: radius.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scrollContent: {
    paddingBottom: spacing['4xl'],
  },
  searchContainer: {
    paddingHorizontal: spacing['2xl'],
    paddingTop: spacing.lg,
    marginBottom: spacing.md,
  },
  section: {
    paddingHorizontal: spacing['2xl'],
    marginTop: spacing.lg,
  },
  categoriesSection: {
    paddingHorizontal: spacing['2xl'],
    marginTop: spacing['3xl'],
  },
  carouselSection: {
    marginTop: spacing.xl,
  },
  carouselContent: {
    paddingHorizontal: CAROUSEL_HORIZONTAL_PADDING,
    gap: CARD_GAP,
  },
  carouselCardOuter: {
    width: CARD_WIDTH,
  },
  dotsContainer: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: spacing.sm,
    gap: spacing.xs,
  },
  dot: {
    width: 7,
    height: 7,
    borderRadius: 4,
  },
  categoryGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'flex-start',
    gap: spacing.sm,
  },
  categoryItem: {
    width: (SCREEN_WIDTH - spacing['2xl'] * 2 - spacing.sm * 2) / 3,
  },
  categoryCell: {
    height: CATEGORY_CELL_SIZE,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.sm,
  },
});
