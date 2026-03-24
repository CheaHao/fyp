import React, { useState, useCallback, useMemo, useEffect } from 'react';
import {
  View,
  Text,
  Image,
  FlatList,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  Dimensions,
} from 'react-native';
import { useRouter, useLocalSearchParams, Stack } from 'expo-router';
import { Package, SlidersHorizontal, Heart } from 'lucide-react-native';
import { useTheme, typography, spacing, radius, shadows } from '@/lib/theme';
import { useSearchProducts } from '@/hooks/use-search';
import { useCategories } from '@/hooks/use-categories';
import { useAidPrograms } from '@/hooks/use-aid';
import { SearchBar, EmptyState } from '@/components/ui';
import { SearchFilterPanel } from '@/components/search/SearchFilterPanel';
import { formatPrice } from '@/lib/utils';
import { SEARCH_DEBOUNCE_MS } from '@/lib/constants';
import type { SearchResult } from '@/types';

const SCREEN_WIDTH = Dimensions.get('window').width;
const GRID_GAP = spacing.sm;
const GRID_PADDING = spacing.lg;
const CARD_WIDTH = (SCREEN_WIDTH - GRID_PADDING * 2 - GRID_GAP) / 2;

function firstParam(value: string | string[] | undefined): string {
  if (Array.isArray(value)) return value[0] ?? '';
  return value ?? '';
}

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
  const [selectedCategory, setSelectedCategory] = useState(firstParam(params.categoryId));
  const [selectedAidProgram, setSelectedAidProgram] = useState(firstParam(params.aidProgramId));
  const [filterOpen, setFilterOpen] = useState(false);
  const debounceRef = React.useRef<ReturnType<typeof setTimeout>>(undefined);

  useEffect(() => {
    setSelectedCategory(firstParam(params.categoryId));
    setSelectedAidProgram(firstParam(params.aidProgramId));
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = undefined;
    setQuery('');
    setDebouncedQuery('');
    setFilterOpen(false);
  }, [params.categoryId, params.aidProgramId]);

  const { data: categoriesData } = useCategories();
  const { data: aidData } = useAidPrograms();
  const categories = categoriesData?.data ?? [];
  const aidPrograms = aidData?.data ?? [];
  const categoryMap = useMemo(
    () => new Map(categories.map((category) => [category.categoryId, category.categoryName])),
    [categories],
  );
  const aidProgramMap = useMemo(
    () => new Map(aidPrograms.map((program) => [program.aidProgramId, program.name])),
    [aidPrograms],
  );
  const selectedCategoryLabel = selectedCategory ? categoryMap.get(selectedCategory) ?? 'Selected category' : 'All categories';
  const selectedAidProgramLabel = selectedAidProgram
    ? aidProgramMap.get(selectedAidProgram) ?? 'Selected program'
    : 'Any program';
  const activeFilterCount = Number(Boolean(selectedCategory)) + Number(Boolean(selectedAidProgram));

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
              onPress={() => setFilterOpen(true)}
              style={[
                styles.filterToggle,
                {
                  backgroundColor: filterOpen ? theme.colors.primary : theme.colors.surface,
                  borderColor: filterOpen ? theme.colors.primary : theme.colors.border,
                },
              ]}
            >
              <SlidersHorizontal size={18} color={filterOpen ? '#fff' : theme.colors.text} />
            </TouchableOpacity>
          </View>
          <View
            style={[
              styles.summaryCard,
              {
                backgroundColor: theme.colors.surface,
                borderColor: theme.colors.border,
              },
            ]}
          >
            <View style={styles.summaryTopRow}>
              <View style={{ flex: 1 }}>
                <Text style={[typography.bodySemibold, { color: theme.colors.text }]}>
                  Refine results
                </Text>
                <Text style={[typography.small, { color: theme.colors.textSecondary }]}>
                  {activeFilterCount > 0
                    ? `${activeFilterCount} active filter${activeFilterCount > 1 ? 's' : ''}`
                    : 'No filters applied yet'}
                </Text>
              </View>
              <TouchableOpacity
                onPress={() => setFilterOpen(true)}
                style={[styles.openButton, { backgroundColor: theme.colors.primary }]}
              >
                <Text style={styles.openButtonText}>Open filters</Text>
              </TouchableOpacity>
            </View>

            <View style={styles.summaryChips}>
              <View style={[styles.summaryChip, { backgroundColor: theme.colors.background }]}>
                <Text style={[styles.summaryChipLabel, { color: theme.colors.textSecondary }]}>
                  Category
                </Text>
                <Text numberOfLines={1} style={[styles.summaryChipValue, { color: theme.colors.text }]}>
                  {selectedCategoryLabel}
                </Text>
              </View>
              <View style={[styles.summaryChip, { backgroundColor: theme.colors.background }]}>
                <Text style={[styles.summaryChipLabel, { color: theme.colors.textSecondary }]}>
                  Aid
                </Text>
                <Text numberOfLines={1} style={[styles.summaryChipValue, { color: theme.colors.text }]}>
                  {selectedAidProgramLabel}
                </Text>
              </View>
            </View>
          </View>
        </View>
        <SearchFilterPanel
          visible={filterOpen}
          categories={categories}
          aidPrograms={aidPrograms}
          selectedCategory={selectedCategory}
          selectedAidProgram={selectedAidProgram}
          onSelectCategory={setSelectedCategory}
          onSelectAidProgram={setSelectedAidProgram}
          onClearAll={() => {
            setSelectedCategory('');
            setSelectedAidProgram('');
          }}
          onClose={() => setFilterOpen(false)}
        />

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
  summaryCard: {
    borderWidth: 1,
    borderRadius: radius.xl,
    padding: spacing.md,
    gap: spacing.md,
  },
  summaryTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  openButton: {
    borderRadius: radius.full,
    paddingHorizontal: spacing.md,
    paddingVertical: 10,
  },
  openButtonText: {
    color: '#fff',
    fontSize: 13,
    fontWeight: '700',
    lineHeight: 18,
  },
  summaryChips: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  summaryChip: {
    flex: 1,
    borderRadius: radius.lg,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    gap: 2,
  },
  summaryChipLabel: {
    fontSize: 11,
    fontWeight: '500',
    lineHeight: 14,
  },
  summaryChipValue: {
    fontSize: 13,
    fontWeight: '600',
    lineHeight: 18,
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
