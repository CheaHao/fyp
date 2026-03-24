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
import { useRouter, useLocalSearchParams } from 'expo-router';
import { SlidersHorizontal } from 'lucide-react-native';
import { useTheme, typography, spacing, radius } from '@/lib/theme';
import { useSearchProducts } from '@/hooks/use-search';
import { useCategories } from '@/hooks/use-categories';
import { useAidPrograms } from '@/hooks/use-aid';
import { SearchBar, EmptyState, ProductCard } from '@/components/ui';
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
        <EmptyState title="Search Products" description="Type to search or select a filter above" />
      ) : isLoading ? (
        <View style={styles.center}>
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
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
