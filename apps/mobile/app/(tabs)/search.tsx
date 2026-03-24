import React, { useState, useCallback, useMemo } from 'react';
import {
  View,
  Text,
  Image,
  FlatList,
  TouchableOpacity,
  ActivityIndicator,
  ScrollView,
  Dimensions,
} from 'react-native';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { SlidersHorizontal } from 'lucide-react-native';
import { useTheme } from '@/lib/theme';
import { useSearchProducts } from '@/hooks/use-search';
import { useCategories } from '@/hooks/use-categories';
import { useAidPrograms } from '@/hooks/use-aid';
import { SearchBar, EmptyState, ProductCard } from '@/components/ui';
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
      <View className="p-4 gap-2">
        <View className="flex-row items-center gap-2">
          <View className="flex-1">
            <SearchBar value={query} onChangeText={handleQueryChange} autoFocus />
          </View>
          <TouchableOpacity
            onPress={() => setShowFilters((v) => !v)}
            className={`w-11 h-11 rounded-lg border items-center justify-center ${
              showFilters
                ? 'bg-primary-500 dark:bg-primary-400 border-primary-500 dark:border-primary-400'
                : 'bg-gray-50 dark:bg-slate-800 border-gray-200 dark:border-slate-700'
            }`}
          >
            <SlidersHorizontal size={18} color={showFilters ? '#fff' : theme.colors.text} />
          </TouchableOpacity>
        </View>
        {showFilters && (
          <>
            {/* Category filter */}
            <Text className="text-[13px] leading-[18px] font-medium text-gray-500 dark:text-gray-400">
              Category
            </Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false}>
              <View className="flex-row gap-2">
                {categories.map((cat) => {
                  const active = selectedCategory === cat.categoryId;
                  return (
                    <TouchableOpacity
                      key={cat.categoryId}
                      onPress={() => setSelectedCategory(active ? '' : cat.categoryId)}
                      activeOpacity={0.7}
                    >
                      <View
                        className={`px-3 py-[6px] rounded-full border ${
                          active
                            ? 'bg-primary-500 dark:bg-primary-400 border-primary-500 dark:border-primary-400'
                            : 'bg-gray-50 dark:bg-slate-800 border-gray-200 dark:border-slate-700'
                        }`}
                      >
                        <Text
                          className={`text-[13px] leading-[18px] font-medium ${
                            active ? 'text-white' : 'text-gray-900 dark:text-gray-50'
                          }`}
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
            <Text className="text-[13px] leading-[18px] font-medium text-gray-500 dark:text-gray-400">
              Aid Program
            </Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false}>
              <View className="flex-row gap-2">
                {aidPrograms.map((prog) => {
                  const active = selectedAidProgram === prog.aidProgramId;
                  return (
                    <TouchableOpacity
                      key={prog.aidProgramId}
                      onPress={() => setSelectedAidProgram(active ? '' : prog.aidProgramId)}
                      activeOpacity={0.7}
                    >
                      <View
                        className={`px-3 py-[6px] rounded-full border ${
                          active
                            ? 'bg-primary-500 dark:bg-primary-400 border-primary-500 dark:border-primary-400'
                            : 'bg-gray-50 dark:bg-slate-800 border-gray-200 dark:border-slate-700'
                        }`}
                      >
                        <Text
                          className={`text-[13px] leading-[18px] font-medium ${
                            active ? 'text-white' : 'text-gray-900 dark:text-gray-50'
                          }`}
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
