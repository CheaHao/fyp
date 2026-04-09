import React, { useState, useCallback, useMemo } from 'react';
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  ActivityIndicator,
  Dimensions,
} from 'react-native';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { SlidersHorizontal } from 'lucide-react-native';
import { useTheme, typography, spacing, radius } from '@/lib/theme';
import { useSearchProducts } from '@/hooks/use-search';
import { useCategories } from '@/hooks/use-categories';
import { useAidPrograms } from '@/hooks/use-aid';
import { SearchBar, EmptyState, ProductCard } from '@/components/ui';
import { SearchFilterPanel } from '@/components/search/SearchFilterPanel';
import { SEARCH_DEBOUNCE_MS } from '@/lib/constants';
import type { SearchResult } from '@/types';

const SCREEN_WIDTH = Dimensions.get('window').width;
const GRID_GAP = 8;
const GRID_PADDING = 16;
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
  const [filterOpen, setFilterOpen] = useState(false);
  const debounceRef = React.useRef<ReturnType<typeof setTimeout>>(undefined);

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

  const activeFilterCount = Number(Boolean(selectedCategory)) + Number(Boolean(selectedAidProgram));
  const selectedCategoryLabel = selectedCategory
    ? (categoryMap.get(selectedCategory) ?? 'Selected category')
    : 'All categories';
  const selectedAidProgramLabel = selectedAidProgram
    ? (aidProgramMap.get(selectedAidProgram) ?? 'Selected program')
    : 'Any program';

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

  const results = useMemo(() => {
    const all = data?.pages.flatMap((p) => p.data) ?? [];
    const seen = new Set<string>();
    return all.filter((item) => {
      if (seen.has(item.productId)) return false;
      seen.add(item.productId);
      return true;
    });
  }, [data]);

  const renderItem = useCallback(
    ({ item }: { item: SearchResult }) => (
      <TouchableOpacity
        onPress={() => router.push(`/product/${item.productId}`)}
        activeOpacity={0.7}
        style={{ width: CARD_WIDTH }}
      >
        <ProductCard
          cardWidth={CARD_WIDTH}
          imageUrl={item.imageUrl}
          name={item.name}
          categoryName={item.categoryName}
          price={item.cheapestPrice}
          isAidEligible={item.isAidEligible}
        />
      </TouchableOpacity>
    ),
    [router],
  );

  return (
    <View className="flex-1 bg-white dark:bg-slate-950">
      <View className="px-4 pt-4 pb-3 gap-3">
        <View className="flex-row items-center gap-2">
          <View className="flex-1">
            <SearchBar value={query} onChangeText={handleQueryChange} autoFocus />
          </View>
          <TouchableOpacity
            onPress={() => setFilterOpen(true)}
            className={`w-11 h-11 rounded-lg border items-center justify-center ${
              filterOpen
                ? 'bg-primary-500 dark:bg-primary-400 border-primary-500 dark:border-primary-400'
                : 'bg-gray-50 dark:bg-slate-800 border-gray-200 dark:border-slate-700'
            }`}
          >
            <SlidersHorizontal size={18} color={filterOpen ? '#fff' : theme.colors.text} />
          </TouchableOpacity>
        </View>

        <View className="flex-row items-center justify-between">
          <Text style={[typography.small, { color: theme.colors.textSecondary }]}>
            {activeFilterCount > 0
              ? `${activeFilterCount} active filter${activeFilterCount > 1 ? 's' : ''} · ${selectedCategoryLabel} · ${selectedAidProgramLabel}`
              : 'No filters applied'}
          </Text>
          <TouchableOpacity onPress={() => setFilterOpen(true)}>
            <Text style={[typography.small, { color: theme.colors.primary, fontWeight: '600' }]}>
              Open filters
            </Text>
          </TouchableOpacity>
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

      {debouncedQuery.length < 2 && !selectedCategory && !selectedAidProgram ? (
        <EmptyState title="Search Products" description="Type to search or select a filter above" />
      ) : isLoading ? (
        <View className="flex-1 items-center justify-center">
          <ActivityIndicator size="large" color={theme.colors.primary} />
        </View>
      ) : results.length === 0 ? (
        <EmptyState title="No Results" description={`No products found for "${debouncedQuery}"`} />
      ) : (
        <FlatList
          data={results}
          keyExtractor={(item) => item.productId}
          renderItem={renderItem}
          numColumns={2}
          columnWrapperStyle={{ paddingHorizontal: GRID_PADDING, gap: GRID_GAP }}
          contentContainerStyle={{ paddingBottom: 32, gap: GRID_GAP }}
          onEndReached={() => {
            if (hasNextPage) fetchNextPage();
          }}
          onEndReachedThreshold={0.5}
          windowSize={5}
          maxToRenderPerBatch={10}
          removeClippedSubviews
          ListHeaderComponent={
            <Text
              className="text-[13px] leading-[18px] text-gray-500 dark:text-gray-400 pb-2"
              style={{ paddingHorizontal: GRID_PADDING }}
            >
              {data?.pages[0]?.total ?? 0} results
            </Text>
          }
          ListFooterComponent={
            isFetchingNextPage ? (
              <ActivityIndicator style={{ padding: 16 }} color={theme.colors.primary} />
            ) : null
          }
        />
      )}
    </View>
  );
}

const styles = {} as const;
