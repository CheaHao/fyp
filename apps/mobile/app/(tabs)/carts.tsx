import React, { useState } from 'react';
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  Alert,
  ActivityIndicator,
  RefreshControl,
} from 'react-native';
import { useRouter } from 'expo-router';
import { Plus, ShoppingCart, Trash2, ArrowRightLeft } from 'lucide-react-native';
import { useTheme } from '@/lib/theme';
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
      <Card style={{ padding: 16 }}>
        <View className="flex-row items-center">
          <View className="w-10 h-10 rounded-lg items-center justify-center mr-3 bg-primary-500/10 dark:bg-primary-400/10">
            <ShoppingCart size={20} color={theme.colors.primary} />
          </View>
          <View className="flex-1 mr-2">
            <Text className="text-base leading-[22px] font-medium text-gray-900 dark:text-gray-50">
              {item.name}
            </Text>
            <Text className="text-[13px] leading-[18px] text-gray-500 dark:text-gray-400">
              {item.status === 'active' ? 'Items' : 'Completed'} · {formatDate(item.updatedAt)}
            </Text>
          </View>
          <Badge
            label={item.status === 'active' ? 'Active' : 'Completed'}
            variant={item.status === 'active' ? 'primary' : 'success'}
          />
        </View>
        <View className="flex-row justify-end items-center mt-3 gap-4">
          <TouchableOpacity onPress={onCompare} className="flex-row items-center gap-1">
            <ArrowRightLeft size={16} color={theme.colors.primary} />
            <Text className="text-[13px] leading-[18px] font-medium text-primary-500 dark:text-primary-400">
              Compare
            </Text>
          </TouchableOpacity>
          <TouchableOpacity onPress={onDelete} className="flex-row items-center gap-1">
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
    <View className="flex-1 bg-white dark:bg-slate-950">
      {/* Create cart input */}
      {showCreate && (
        <View className="flex-row items-center gap-2 p-4 border-b border-gray-200 dark:border-slate-700">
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
        <View className="flex-1 items-center justify-center">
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
          contentContainerStyle={{ padding: 16, gap: 12 }}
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
          className="absolute right-6 bottom-6 w-14 h-14 rounded-[28px] items-center justify-center bg-primary-500 dark:bg-primary-400 shadow-lg"
          onPress={() => setShowCreate(true)}
          activeOpacity={0.8}
        >
          <Plus size={24} color="#fff" />
        </TouchableOpacity>
      )}
    </View>
  );
}
