import React, { useState } from 'react';
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  ActivityIndicator,
  RefreshControl,
  Alert,
} from 'react-native';
import { useRouter } from 'expo-router';
import {
  Plus,
  ChevronDown,
  ChevronUp,
  Package,
  PencilLine,
  Check,
  Trash2,
} from 'lucide-react-native';
import { useTheme, typography, spacing } from '@/lib/theme';
import { useCarts, useCreateCart, useCart, useUpdateCart, useDeleteCart } from '@/hooks/use-carts';
import { Card, Button, EmptyState, Input } from '@/components/ui';
import { formatDate } from '@/lib/utils';
import { CartItemRow } from '@/components/cart/cart-item-row';
import type { Cart } from '@/types';

function CartItemsDropdown({ cartId }: { cartId: string }) {
  const theme = useTheme();
  const { data: cart, isLoading } = useCart(cartId);

  if (isLoading) {
    return (
      <View style={{ paddingTop: spacing.md, alignItems: 'center' }}>
        <ActivityIndicator size="small" color={theme.colors.primary} />
      </View>
    );
  }

  const items = cart?.items ?? [];

  if (items.length === 0) {
    return (
      <View style={{ paddingTop: spacing.md }}>
        <Text style={[typography.caption, { color: theme.colors.textSecondary }]}>
          No products in this cart yet.
        </Text>
      </View>
    );
  }

  return (
    <View style={{ paddingTop: spacing.md, gap: spacing.sm }}>
      {items.map((item) => (
        <CartItemRow key={item.cartItemId} cartId={cartId} item={item} />
      ))}
    </View>
  );
}

function CartCard({
  item,
  expanded,
  selected,
  onToggle,
  onSelect,
  onEdit,
  onDelete,
  editing,
  editName,
  setEditName,
  editPlaceholder,
  onSaveEdit,
  isSaving,
  isDeleting,
}: {
  item: Cart;
  expanded: boolean;
  selected: boolean;
  onToggle: () => void;
  onSelect: () => void;
  onEdit: () => void;
  onDelete: () => void;
  editing: boolean;
  editName: string;
  setEditName: (value: string) => void;
  editPlaceholder: string;
  onSaveEdit: () => void;
  isSaving: boolean;
  isDeleting: boolean;
}) {
  const theme = useTheme();

  return (
    <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm }}>
      <TouchableOpacity
        onPress={onSelect}
        activeOpacity={0.75}
        accessibilityRole="radio"
        accessibilityState={{ checked: selected }}
        style={{
          width: 28,
          height: 28,
          borderRadius: 14,
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: theme.colors.background,
          borderWidth: 1.5,
          borderColor: selected ? theme.colors.primary : theme.colors.border,
          marginTop: 14,
        }}
      >
        {selected ? (
          <View
            style={{
              width: 14,
              height: 14,
              borderRadius: 7,
              backgroundColor: theme.colors.primary,
            }}
          />
        ) : null}
      </TouchableOpacity>
      <Card
        style={{
          flex: 1,
          padding: 16,
          borderRadius: 20,
          borderWidth: 1,
          borderColor: selected ? theme.colors.primary : theme.colors.border,
          backgroundColor: selected ? theme.colors.primary + '08' : theme.colors.surface,
        }}
        elevated
      >
        <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: spacing.md }}>
          <View style={{ flex: 1, gap: 4 }}>
            {editing ? (
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
                <Input
                  value={editName}
                  onChangeText={setEditName}
                  placeholder={editPlaceholder}
                  containerStyle={{ flex: 1 }}
                  autoFocus
                  onSubmitEditing={onSaveEdit}
                />
                <TouchableOpacity
                  onPress={onSaveEdit}
                  activeOpacity={0.75}
                  disabled={isSaving}
                  style={{
                    width: 32,
                    height: 32,
                    borderRadius: 999,
                    alignItems: 'center',
                    justifyContent: 'center',
                    backgroundColor: theme.colors.primary + '10',
                    borderWidth: 1,
                    borderColor: theme.colors.primary + '20',
                    opacity: isSaving ? 0.7 : 1,
                  }}
                >
                  <Check size={15} color={theme.colors.primary} />
                </TouchableOpacity>
              </View>
            ) : (
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
                <Text
                  numberOfLines={1}
                  style={[typography.bodyMedium, { color: theme.colors.text, flex: 1 }]}
                >
                  {item.name}
                </Text>
                <TouchableOpacity
                  onPress={onEdit}
                  activeOpacity={0.75}
                  style={{
                    width: 32,
                    height: 32,
                    borderRadius: 999,
                    alignItems: 'center',
                    justifyContent: 'center',
                    backgroundColor: theme.colors.surface,
                    borderWidth: 1,
                    borderColor: theme.colors.border,
                  }}
                >
                  <PencilLine size={15} color={theme.colors.textSecondary} />
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={onDelete}
                  activeOpacity={0.75}
                  disabled={isDeleting}
                  style={{
                    width: 32,
                    height: 32,
                    borderRadius: 999,
                    alignItems: 'center',
                    justifyContent: 'center',
                    backgroundColor: theme.colors.destructive + '10',
                    borderWidth: 1,
                    borderColor: theme.colors.destructive + '20',
                    opacity: isDeleting ? 0.7 : 1,
                  }}
                >
                  <Trash2 size={15} color={theme.colors.destructive} />
                </TouchableOpacity>
              </View>
            )}
            <Text style={[typography.caption, { color: theme.colors.textSecondary }]}>
              Updated {formatDate(item.updatedAt)}
            </Text>
          </View>

          <TouchableOpacity
            onPress={onToggle}
            activeOpacity={0.75}
            style={{
              width: 32,
              height: 32,
              borderRadius: 999,
              alignItems: 'center',
              justifyContent: 'center',
              backgroundColor: theme.colors.primary + '10',
              borderWidth: 1,
              borderColor: theme.colors.primary + '20',
            }}
          >
            {expanded ? (
              <ChevronUp size={16} color={theme.colors.primary} />
            ) : (
              <ChevronDown size={16} color={theme.colors.primary} />
            )}
          </TouchableOpacity>
        </View>
        {expanded && <CartItemsDropdown cartId={item.cartId} />}
      </Card>
    </View>
  );
}

export default function CartsScreen() {
  const theme = useTheme();
  const router = useRouter();
  const { data, isLoading, refetch } = useCarts();
  const createCart = useCreateCart();
  const updateCart = useUpdateCart();
  const deleteCart = useDeleteCart();
  const [showCreate, setShowCreate] = useState(false);
  const [newName, setNewName] = useState('');
  const [refreshing, setRefreshing] = useState(false);
  const [expandedCartId, setExpandedCartId] = useState<string | null>(null);
  const [editingCartId, setEditingCartId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');
  const [deletingCartId, setDeletingCartId] = useState<string | null>(null);
  const [selectedCartId, setSelectedCartId] = useState<string | null>(null);

  const carts = data?.data ?? [];

  const handleCreate = async () => {
    if (!newName.trim()) return;
    await createCart.mutateAsync({ name: newName.trim() });
    setNewName('');
    setShowCreate(false);
  };

  const handleEdit = (cart: Cart) => {
    setEditingCartId(cart.cartId);
    setEditName('');
    setExpandedCartId(cart.cartId);
  };

  const handleSaveEdit = async (cart: Cart) => {
    const trimmed = editName.trim();
    const nextName = trimmed || cart.name;

    await updateCart.mutateAsync({ id: cart.cartId, data: { name: nextName } });
    setEditingCartId(null);
    setEditName('');
  };

  const handleDelete = (cart: Cart) => {
    Alert.alert('Delete Cart', `Delete "${cart.name}"?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          try {
            setDeletingCartId(cart.cartId);
            await deleteCart.mutateAsync(cart.cartId);
            if (expandedCartId === cart.cartId) setExpandedCartId(null);
            if (editingCartId === cart.cartId) {
              setEditingCartId(null);
              setEditName('');
            }
            if (selectedCartId === cart.cartId) setSelectedCartId(null);
          } finally {
            setDeletingCartId(null);
          }
        },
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
          icon={<Package size={48} color={theme.colors.textTertiary} />}
          title="No Carts Yet"
          description="Create a shopping cart to organize products"
          action={<Button title="Create Cart" onPress={() => setShowCreate(true)} />}
        />
      ) : (
        <FlatList
          data={carts}
          keyExtractor={(c) => c.cartId}
          contentContainerStyle={{
            padding: 16,
            gap: 12,
            paddingBottom: 180,
          }}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
          renderItem={({ item }) => (
            <CartCard
              item={item}
              expanded={expandedCartId === item.cartId}
              selected={selectedCartId === item.cartId}
              onToggle={() =>
                setExpandedCartId((current) => (current === item.cartId ? null : item.cartId))
              }
              onSelect={() =>
                setSelectedCartId((current) => (current === item.cartId ? null : item.cartId))
              }
              onEdit={() => handleEdit(item)}
              onDelete={() => handleDelete(item)}
              editing={editingCartId === item.cartId}
              editName={editName}
              setEditName={setEditName}
              editPlaceholder={item.name}
              onSaveEdit={() => handleSaveEdit(item)}
              isSaving={updateCart.isPending}
              isDeleting={deleteCart.isPending && deletingCartId === item.cartId}
            />
          )}
        />
      )}

      <View
        style={{
          position: 'absolute',
          left: 0,
          right: 0,
          bottom: 0,
          padding: spacing.lg,
          paddingBottom: spacing['2xl'],
          backgroundColor: theme.colors.background,
          borderTopWidth: 1,
          borderTopColor: theme.colors.border,
        }}
      >
        <Button
          title={selectedCartId ? 'Compare Prices' : 'Select a cart to compare'}
          onPress={() => selectedCartId && router.push(`/cart/compare/${selectedCartId}`)}
          fullWidth
          variant="primary"
          style={{
            height: 50,
            backgroundColor: selectedCartId ? theme.colors.primary : theme.colors.primary + '08',
            borderWidth: 1,
            borderColor: selectedCartId ? theme.colors.primary : theme.colors.primary + '18',
          }}
          textStyle={{
            color: selectedCartId ? '#fff' : theme.colors.primary,
          }}
        />
      </View>

      <TouchableOpacity
        className="absolute right-6 bottom-32 w-14 h-14 rounded-[28px] items-center justify-center bg-primary-500 dark:bg-primary-400 shadow-lg"
        onPress={() => setShowCreate(true)}
        activeOpacity={0.8}
      >
        <Plus size={24} color="#fff" />
      </TouchableOpacity>
    </View>
  );
}
