import React, { useState, useCallback, useMemo } from 'react';
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
} from 'react-native';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { Package, SlidersHorizontal } from 'lucide-react-native';
import { useTheme, typography, spacing, radius } from '@/lib/theme';
import { useSearchProducts } from '@/hooks/use-search';
import { useCategories } from '@/hooks/use-categories';
import { SearchBar, Card, Badge, EmptyState } from '@/components/ui';
import { formatPrice } from '@/lib/utils';
import { SEARCH_DEBOUNCE_MS } from '@/lib/constants';
import type { SearchResult } from '@/types';

export default function SearchScreen() {
  const theme = useTheme();
  const router = useRouter();
  const params = useLocalSearchParams<{ categoryId?: string; categoryName?: string }>();
  const [query, setQuery] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState(params.categoryId || '');
  const debounceRef = React.useRef<ReturnType<typeof setTimeout>>(undefined);

  const { data: categoriesData } = useCategories();
  const categories = categoriesData?.data ?? [];

  const handleQueryChange = useCallback((text: string) => {
    setQuery(text);
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => setDebouncedQuery(text), SEARCH_DEBOUNCE_MS);
  }, []);

  const { data, isLoading, fetchNextPage, hasNextPage, isFetchingNextPage } = useSearchProducts({
    q: debouncedQuery,
    categoryId: selectedCategory || undefined,
  });

  const results = useMemo(() => data?.pages.flatMap((p) => p.data) ?? [], [data]);

  const renderItem = useCallback(
    ({ item }: { item: SearchResult }) => (
      <TouchableOpacity
        onPress={() => router.push(`/product/${item.productId}`)}
        activeOpacity={0.7}
      >
        <Card style={styles.resultCard}>
          <View style={[styles.icon, { backgroundColor: theme.colors.primary + '10' }]}>
            <Package size={20} color={theme.colors.primary} />
          </View>
          <View style={styles.resultInfo}>
            <Text numberOfLines={2} style={[typography.bodyMedium, { color: theme.colors.text }]}>
              {item.name}
            </Text>
            {item.categoryName && (
              <Text style={[typography.caption, { color: theme.colors.textSecondary }]}>
                {item.categoryName}
              </Text>
            )}
          </View>
          {item.cheapestPrice != null && (
            <View style={styles.priceCol}>
              <Text style={[typography.priceSmall, { color: theme.colors.primary }]}>
                {formatPrice(item.cheapestPrice)}
              </Text>
              {item.retailerCount > 1 && (
                <Text style={[typography.caption, { color: theme.colors.textTertiary }]}>
                  {item.retailerCount} stores
                </Text>
              )}
            </View>
          )}
        </Card>
      </TouchableOpacity>
    ),
    [theme, router],
  );

  return (
    <View style={[styles.flex, { backgroundColor: theme.colors.background }]}>
      <View style={styles.searchHeader}>
        <SearchBar value={query} onChangeText={handleQueryChange} autoFocus />
        {/* Category chips */}
        <FlatList
          data={categories}
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.chips}
          keyExtractor={(c) => c.categoryId}
          renderItem={({ item: cat }) => {
            const active = selectedCategory === cat.categoryId;
            return (
              <TouchableOpacity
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
          }}
        />
      </View>

      {/* Results */}
      {debouncedQuery.length < 2 ? (
        <EmptyState title="Search Products" description="Type at least 2 characters to search" />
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
          contentContainerStyle={styles.listContent}
          onEndReached={() => {
            if (hasNextPage) fetchNextPage();
          }}
          onEndReachedThreshold={0.5}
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
    gap: spacing.md,
  },
  chips: {
    gap: spacing.sm,
  },
  chip: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs + 2,
    borderRadius: radius.full,
    borderWidth: 1,
  },
  resultCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: spacing.md,
    marginHorizontal: spacing.lg,
    marginBottom: spacing.sm,
  },
  icon: {
    width: 40,
    height: 40,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: spacing.md,
  },
  resultInfo: {
    flex: 1,
    marginRight: spacing.sm,
  },
  priceCol: {
    alignItems: 'flex-end',
  },
  listContent: {
    paddingBottom: spacing['3xl'],
  },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
