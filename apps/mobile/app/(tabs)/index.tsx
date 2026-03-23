import React from 'react';
import {
  View,
  Text,
  ScrollView,
  FlatList,
  TouchableOpacity,
  StyleSheet,
  RefreshControl,
  ActivityIndicator,
} from 'react-native';
import { useRouter } from 'expo-router';
import { ChevronRight, TrendingDown, Package, MapPin } from 'lucide-react-native';
import { useTheme, typography, spacing, radius } from '@/lib/theme';
import { useProducts } from '@/hooks/use-products';
import { useCategories } from '@/hooks/use-categories';
import { useAuth } from '@/contexts/auth-context';
import { Card, PriceText, Skeleton, Badge } from '@/components/ui';
import { formatPrice } from '@/lib/utils';
import type { Product, Category } from '@/types';

function SectionHeader({ title, onSeeAll }: { title: string; onSeeAll?: () => void }) {
  const theme = useTheme();
  return (
    <View style={styles.sectionHeader}>
      <Text style={[typography.h3, { color: theme.colors.text }]}>{title}</Text>
      {onSeeAll && (
        <TouchableOpacity onPress={onSeeAll} hitSlop={8}>
          <View style={styles.seeAll}>
            <Text style={[typography.captionMedium, { color: theme.colors.primary }]}>See All</Text>
            <ChevronRight size={14} color={theme.colors.primary} />
          </View>
        </TouchableOpacity>
      )}
    </View>
  );
}

function ProductCard({ item, onPress }: { item: Product; onPress: () => void }) {
  const theme = useTheme();
  return (
    <TouchableOpacity onPress={onPress} activeOpacity={0.7}>
      <Card style={styles.productCard}>
        <View style={[styles.productIcon, { backgroundColor: theme.colors.primary + '10' }]}>
          <Package size={24} color={theme.colors.primary} />
        </View>
        <Text
          numberOfLines={2}
          style={[typography.captionMedium, { color: theme.colors.text, marginTop: spacing.sm }]}
        >
          {item.name}
        </Text>
        {item.unitLabel && (
          <Text style={[typography.small, { color: theme.colors.textTertiary }]}>
            {item.unitLabel}
          </Text>
        )}
      </Card>
    </TouchableOpacity>
  );
}

function CategoryChip({ item, onPress }: { item: Category; onPress: () => void }) {
  const theme = useTheme();
  return (
    <TouchableOpacity onPress={onPress} activeOpacity={0.7}>
      <View
        style={[
          styles.categoryChip,
          { backgroundColor: theme.colors.surface, borderColor: theme.colors.border },
        ]}
      >
        <Text style={[typography.captionMedium, { color: theme.colors.text }]}>
          {item.categoryName}
        </Text>
      </View>
    </TouchableOpacity>
  );
}

function LoadingState() {
  return (
    <View style={styles.loadingRow}>
      {[1, 2, 3].map((i) => (
        <Skeleton key={i} width={140} height={120} borderRadius={radius.lg} />
      ))}
    </View>
  );
}

export default function HomeScreen() {
  const theme = useTheme();
  const router = useRouter();
  const { user } = useAuth();
  const { data: productsData, isLoading: productsLoading, refetch } = useProducts({ limit: 10 });
  const { data: categoriesData, isLoading: categoriesLoading } = useCategories();
  const [refreshing, setRefreshing] = React.useState(false);

  const products = productsData?.data ?? [];
  const categories = categoriesData?.data ?? [];

  const onRefresh = async () => {
    setRefreshing(true);
    await refetch();
    setRefreshing(false);
  };

  return (
    <ScrollView
      style={[styles.flex, { backgroundColor: theme.colors.background }]}
      contentContainerStyle={styles.scrollContent}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
    >
      {/* Greeting */}
      <View style={styles.greeting}>
        <Text style={[typography.h2, { color: theme.colors.text }]}>
          Hi, {user?.email?.split('@')[0] || 'there'} 👋
        </Text>
        <Text style={[typography.body, { color: theme.colors.textSecondary }]}>
          Track prices and save money
        </Text>
      </View>

      {/* Quick Actions */}
      <View style={styles.quickActions}>
        <TouchableOpacity
          style={[styles.quickAction, { backgroundColor: theme.colors.primary }]}
          onPress={() => router.push('/(tabs)/search')}
          activeOpacity={0.8}
        >
          <TrendingDown size={20} color="#fff" />
          <Text style={[typography.captionMedium, { color: '#fff', marginTop: 4 }]}>
            Find Deals
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[
            styles.quickAction,
            {
              backgroundColor: theme.colors.surface,
              borderWidth: 1,
              borderColor: theme.colors.border,
            },
          ]}
          onPress={() => router.push('/stores/map')}
          activeOpacity={0.8}
        >
          <MapPin size={20} color={theme.colors.primary} />
          <Text style={[typography.captionMedium, { color: theme.colors.text, marginTop: 4 }]}>
            Nearby Stores
          </Text>
        </TouchableOpacity>
      </View>

      {/* Categories */}
      <SectionHeader title="Categories" />
      {categoriesLoading ? (
        <LoadingState />
      ) : (
        <FlatList
          data={categories}
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.horizontalList}
          keyExtractor={(item) => item.categoryId}
          renderItem={({ item }) => (
            <CategoryChip
              item={item}
              onPress={() =>
                router.push({
                  pathname: '/(tabs)/search',
                  params: { categoryId: item.categoryId, categoryName: item.categoryName },
                })
              }
            />
          )}
        />
      )}

      {/* Products */}
      <SectionHeader title="Products" onSeeAll={() => router.push('/(tabs)/search')} />
      {productsLoading ? (
        <LoadingState />
      ) : (
        <FlatList
          data={products}
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.horizontalList}
          keyExtractor={(item) => item.productId}
          renderItem={({ item }) => (
            <ProductCard item={item} onPress={() => router.push(`/product/${item.productId}`)} />
          )}
        />
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  scrollContent: {
    paddingBottom: spacing['4xl'],
  },
  greeting: {
    padding: spacing['2xl'],
    paddingBottom: spacing.lg,
  },
  quickActions: {
    flexDirection: 'row',
    paddingHorizontal: spacing['2xl'],
    gap: spacing.md,
    marginBottom: spacing['2xl'],
  },
  quickAction: {
    flex: 1,
    padding: spacing.lg,
    borderRadius: radius.lg,
    alignItems: 'center',
    justifyContent: 'center',
    height: 80,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: spacing['2xl'],
    marginBottom: spacing.md,
    marginTop: spacing.lg,
  },
  seeAll: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
  horizontalList: {
    paddingHorizontal: spacing['2xl'],
    gap: spacing.md,
  },
  productCard: {
    width: 140,
    padding: spacing.md,
  },
  productIcon: {
    width: 48,
    height: 48,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  categoryChip: {
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    borderRadius: radius.full,
    borderWidth: 1,
  },
  loadingRow: {
    flexDirection: 'row',
    paddingHorizontal: spacing['2xl'],
    gap: spacing.md,
  },
});
