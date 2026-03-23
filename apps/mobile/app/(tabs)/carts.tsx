import React, { useState } from 'react';
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  StyleSheet,
  Alert,
  ActivityIndicator,
  RefreshControl,
} from 'react-native';
import { useRouter } from 'expo-router';
import { Plus, ShoppingCart, Trash2, ArrowRightLeft } from 'lucide-react-native';
import { useTheme, typography, spacing, radius } from '@/lib/theme';
import { useCarts, useCreateCart, useDeleteCart } from '@/hooks/use-carts';
import { Card, Button, EmptyState, Input, IconButton, Badge } from '@/components/ui';
import { formatDate } from '@/lib/utils';
import type { Cart } from '@/types';

function CartCard({
  item,
  onPress,
  onCompare,
  onDelete,
}: {
  item: Cart;
  onPress: () => void;
  onCompare: () => void;
  onDelete: () => void;
}) {
  const theme = useTheme();

  return (
    <TouchableOpacity onPress={onPress} activeOpacity={0.7}>
      <Card style={styles.card}>
        <View style={styles.cardTop}>
          <View style={[styles.icon, { backgroundColor: theme.colors.primary + '10' }]}>
            <ShoppingCart size={20} color={theme.colors.primary} />
          </View>
          <View style={styles.cardInfo}>
            <Text style={[typography.bodyMedium, { color: theme.colors.text }]}>{item.name}</Text>
            <Text style={[typography.caption, { color: theme.colors.textSecondary }]}>
              {item.status === 'active' ? 'Items' : 'Completed'} · {formatDate(item.updatedAt)}
            </Text>
          </View>
          <Badge
            label={item.status === 'active' ? 'Active' : 'Completed'}
            variant={item.status === 'active' ? 'primary' : 'success'}
          />
        </View>
        <View style={styles.cardActions}>
          <TouchableOpacity onPress={onCompare} style={styles.actionBtn}>
            <ArrowRightLeft size={16} color={theme.colors.primary} />
            <Text style={[typography.captionMedium, { color: theme.colors.primary }]}>Compare</Text>
          </TouchableOpacity>
          <TouchableOpacity onPress={onDelete} style={styles.actionBtn}>
            <Trash2 size={16} color={theme.colors.destructive} />
          </TouchableOpacity>
        </View>
      </Card>
    </TouchableOpacity>
  );
}

export default function CartsScreen() {
  const theme = useTheme();
  const router = useRouter();
  const { data, isLoading, refetch } = useCarts();
  const createCart = useCreateCart();
  const deleteCart = useDeleteCart();
  const [showCreate, setShowCreate] = useState(false);
  const [newName, setNewName] = useState('');
  const [refreshing, setRefreshing] = useState(false);

  const carts = data?.data ?? [];

  const handleCreate = async () => {
    if (!newName.trim()) return;
    await createCart.mutateAsync({ name: newName.trim() });
    setNewName('');
    setShowCreate(false);
  };

  const handleDelete = (id: string, name: string) => {
    Alert.alert('Delete Cart', `Delete "${name}"?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: () => deleteCart.mutate(id),
      },
    ]);
  };

  const onRefresh = async () => {
    setRefreshing(true);
    await refetch();
    setRefreshing(false);
  };

  return (
    <View style={[styles.flex, { backgroundColor: theme.colors.background }]}>
      {/* Create cart input */}
      {showCreate && (
        <View style={styles.createRow}>
          <Input
            value={newName}
            onChangeText={setNewName}
            placeholder="Cart name"
            containerStyle={{ flex: 1 }}
            autoFocus
          />
          <Button title="Add" onPress={handleCreate} loading={createCart.isPending} size="sm" />
          <Button title="Cancel" variant="ghost" onPress={() => setShowCreate(false)} size="sm" />
        </View>
      )}

      {isLoading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={theme.colors.primary} />
        </View>
      ) : carts.length === 0 ? (
        <EmptyState
          icon={<ShoppingCart size={48} color={theme.colors.textTertiary} />}
          title="No Carts Yet"
          description="Create a shopping cart to compare prices across stores"
          action={<Button title="Create Cart" onPress={() => setShowCreate(true)} />}
        />
      ) : (
        <FlatList
          data={carts}
          keyExtractor={(c) => c.cartId}
          contentContainerStyle={styles.list}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
          renderItem={({ item }) => (
            <CartCard
              item={item}
              onPress={() => router.push(`/cart/${item.cartId}`)}
              onCompare={() => router.push(`/cart/compare/${item.cartId}`)}
              onDelete={() => handleDelete(item.cartId, item.name)}
            />
          )}
        />
      )}

      {/* FAB */}
      {!showCreate && carts.length > 0 && (
        <TouchableOpacity
          style={[styles.fab, { backgroundColor: theme.colors.primary }]}
          onPress={() => setShowCreate(true)}
          activeOpacity={0.8}
        >
          <Plus size={24} color="#fff" />
        </TouchableOpacity>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  createRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    padding: spacing.lg,
    borderBottomWidth: 1,
  },
  list: {
    padding: spacing.lg,
    gap: spacing.md,
  },
  card: {
    padding: spacing.lg,
  },
  cardTop: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  icon: {
    width: 40,
    height: 40,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: spacing.md,
  },
  cardInfo: {
    flex: 1,
    marginRight: spacing.sm,
  },
  cardActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    alignItems: 'center',
    marginTop: spacing.md,
    gap: spacing.lg,
  },
  actionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  fab: {
    position: 'absolute',
    right: spacing['2xl'],
    bottom: spacing['2xl'],
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 4,
  },
});
