import React, { useState, useCallback, useMemo } from 'react';
import {
  View,
  Text,
  Image,
  FlatList,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  ScrollView,
  Dimensions,
} from 'react-native';
import { useRouter, useLocalSearchParams, Stack } from 'expo-router';
import { Package, SlidersHorizontal, Heart } from 'lucide-react-native';
import { useTheme, typography, spacing, radius, shadows } from '@/lib/theme';
import { useSearchProducts } from '@/hooks/use-search';
import { useCategories } from '@/hooks/use-categories';
import { useAidPrograms } from '@/hooks/use-aid';
import { SearchBar, EmptyState } from '@/components/ui';
import { formatPrice } from '@/lib/utils';
import { SEARCH_DEBOUNCE_MS } from '@/lib/constants';
import type { SearchResult } from '@/types';

const SCREEN_WIDTH = Dimensions.get('window').width;
const GRID_GAP = spacing.sm;
const GRID_PADDING = spacing.lg;
const CARD_WIDTH = (SCREEN_WIDTH - GRID_PADDING * 2 - GRID_GAP) / 2;

export default function SearchScreen() {
  const theme = useTheme();
  const router = useRouter();
  const params = useLocalSearchParams<{
    categoryId?: string;
    categoryName?: string;
    aidProgramId?: string;
  }>();
  const [query, setQuery] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState(params.categoryId || '');
  const [selectedAidProgram, setSelectedAidProgram] = useState(params.aidProgramId || '');
  const [showFilters, setShowFilters] = useState(true);
  const debounceRef = React.useRef<ReturnType<typeof setTimeout>>(undefined);

  const { data: categoriesData } = useCategories();
  const { data: aidData } = useAidPrograms();
  const categories = categoriesData?.data ?? [];
  const aidPrograms = aidData?.data ?? [];

  const handleQueryChange = useCallback((text: string) => {
    setQuery(text);
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => setDebouncedQuery(text), SEARCH_DEBOUNCE_MS);
  }, []);

  const { data, isLoading, fetchNextPage, hasNextPage, isFetchingNextPage } = useSearchProducts({
    q: debouncedQuery,
    categoryId: selectedCategory || undefined,
    aidProgramId: selectedAidProgram || undefined,
  });

  const results = useMemo(() => data?.pages.flatMap((p) => p.data) ?? [], [data]);

  const renderItem = useCallback(
    ({ item }: { item: SearchResult }) => (
      <TouchableOpacity
        onPress={() => router.push(`/product/${item.productId}`)}
        activeOpacity={0.7}
        style={styles.gridItem}
      >
        <View style={[styles.card, { backgroundColor: '#FFFFFF', shadowColor: theme.colors.text }]}>
          {/* MyKasih badge */}
          {item.isAidEligible && (
            <View style={[styles.aidBadge, { backgroundColor: '#E91E63' }]}>
              <Heart size={10} color="#fff" fill="#fff" />
              <Text style={styles.aidBadgeText}>MyKasih</Text>
            </View>
          )}

          {/* Product image */}
          <View style={[styles.imageArea, { backgroundColor: '#FFFFFF' }]}>
            {item.imageUrl ? (
              <Image
                source={{ uri: item.imageUrl }}
                style={styles.productImage}
                resizeMode="contain"
              />
            ) : (
              <Package size={36} color={theme.colors.primary + '40'} />
            )}
          </View>

          {/* Info */}
          <View style={styles.cardInfo}>
            {item.categoryName && (
              <Text
                numberOfLines={1}
                style={[typography.small, { color: theme.colors.textTertiary }]}
              >
                {item.categoryName}
              </Text>
            )}
            <Text numberOfLines={2} style={[typography.caption, { color: theme.colors.text }]}>
              {item.name}
            </Text>
            {item.cheapestPrice != null && (
              <Text
                style={[
                  typography.priceSmall,
                  { color: theme.colors.primary, marginTop: spacing.xs },
                ]}
              >
                {formatPrice(item.cheapestPrice)}
              </Text>
            )}
          </View>
        </View>
      </TouchableOpacity>
    ),
    [theme, router],
  );

  return (
    <>
      <Stack.Screen options={{ title: 'Search', headerBackTitle: 'Home' }} />
      <View style={[styles.flex, { backgroundColor: theme.colors.background }]}>
        <View style={styles.searchHeader}>
          <View style={styles.searchRow}>
            <View style={styles.searchBarFlex}>
              <SearchBar value={query} onChangeText={handleQueryChange} autoFocus />
            </View>
            <TouchableOpacity
              onPress={() => setShowFilters((v) => !v)}
              style={[
                styles.filterToggle,
                {
                  backgroundColor: showFilters ? theme.colors.primary : theme.colors.surface,
                  borderColor: showFilters ? theme.colors.primary : theme.colors.border,
                },
              ]}
            >
              <SlidersHorizontal size={18} color={showFilters ? '#fff' : theme.colors.text} />
            </TouchableOpacity>
          </View>
          {showFilters && (
            <>
              {/* Category filter */}
              <Text style={[typography.captionMedium, { color: theme.colors.textSecondary }]}>
                Category
              </Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                <View style={styles.chips}>
                  {categories.map((cat) => {
                    const active = selectedCategory === cat.categoryId;
                    return (
                      <TouchableOpacity
                        key={cat.categoryId}
                        onPress={() => setSelectedCategory(active ? '' : cat.categoryId)}
                        activeOpacity={0.7}
                      >
                        <View
                          style={[
                            styles.chip,
                            {
                              backgroundColor: active ? theme.colors.primary : theme.colors.surface,
                              borderColor: active ? theme.colors.primary : theme.colors.border,
                            },
                          ]}
                        >
                          <Text
                            style={[
                              typography.captionMedium,
                              { color: active ? '#fff' : theme.colors.text },
                            ]}
                          >
                            {cat.categoryName}
                          </Text>
                        </View>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </ScrollView>

              {/* Aid program filter */}
              <Text style={[typography.captionMedium, { color: theme.colors.textSecondary }]}>
                Aid Program
              </Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                <View style={styles.chips}>
                  {aidPrograms.map((prog) => {
                    const active = selectedAidProgram === prog.aidProgramId;
                    return (
                      <TouchableOpacity
                        key={prog.aidProgramId}
                        onPress={() => setSelectedAidProgram(active ? '' : prog.aidProgramId)}
                        activeOpacity={0.7}
                      >
                        <View
                          style={[
                            styles.chip,
                            {
                              backgroundColor: active ? theme.colors.primary : theme.colors.surface,
                              borderColor: active ? theme.colors.primary : theme.colors.border,
                            },
                          ]}
                        >
                          <Text
                            style={[
                              typography.captionMedium,
                              { color: active ? '#fff' : theme.colors.text },
                            ]}
                          >
                            {prog.name}
                          </Text>
                        </View>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </ScrollView>
            </>
          )}
        </View>

        {/* Results */}
        {debouncedQuery.length < 2 && !selectedCategory && !selectedAidProgram ? (
          <EmptyState
            title="Search Products"
            description="Type to search or select a filter above"
          />
        ) : isLoading ? (
          <View style={styles.center}>
            <ActivityIndicator size="large" color={theme.colors.primary} />
          </View>
        ) : results.length === 0 ? (
          <EmptyState title="No Results" description="No products found" />
        ) : (
          <FlatList
            data={results}
            keyExtractor={(item) => item.productId}
            renderItem={renderItem}
            numColumns={2}
            columnWrapperStyle={styles.gridRow}
            contentContainerStyle={styles.gridContent}
            onEndReached={() => {
              if (hasNextPage) fetchNextPage();
            }}
            onEndReachedThreshold={0.5}
            ListHeaderComponent={
              <Text
                style={[
                  typography.caption,
                  {
                    color: theme.colors.textSecondary,
                    paddingHorizontal: GRID_PADDING,
                    paddingBottom: spacing.sm,
                  },
                ]}
              >
                {data?.pages[0]?.total ?? 0} results
              </Text>
            }
            ListFooterComponent={
              isFetchingNextPage ? (
                <ActivityIndicator style={{ padding: spacing.lg }} color={theme.colors.primary} />
              ) : null
            }
          />
        )}
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  searchHeader: {
    padding: spacing.lg,
    gap: spacing.sm,
  },
  searchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  searchBarFlex: {
    flex: 1,
  },
  filterToggle: {
    width: 44,
    height: 44,
    borderRadius: radius.md,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chips: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  chip: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs + 2,
    borderRadius: radius.full,
    borderWidth: 1,
  },
  gridRow: {
    paddingHorizontal: GRID_PADDING,
    gap: GRID_GAP,
  },
  gridContent: {
    paddingBottom: spacing['3xl'],
    gap: GRID_GAP,
  },
  gridItem: {
    width: CARD_WIDTH,
  },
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
    height: CARD_WIDTH * 0.85,
    alignItems: 'center',
    justifyContent: 'center',
  },
  productImage: {
    width: '80%',
    height: '80%',
  },
  cardInfo: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    gap: 2,
    backgroundColor: '#F8F9FA',
  },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
