import React, { useMemo, useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  ActivityIndicator,
  Alert,
  TouchableOpacity,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { Check, Package, Plus, ShoppingCart } from 'lucide-react-native';
import { useTheme, typography, spacing, radius, shadows } from '@/lib/theme';
import { useProduct } from '@/hooks/use-products';
import { useAddCartItem, useCarts, useCreateCart } from '@/hooks/use-carts';
import { Button, Card, EmptyState, Input } from '@/components/ui';
import type { Cart } from '@/types';

export default function AddToCartModal() {
  const theme = useTheme();
  const router = useRouter();
  const { productId } = useLocalSearchParams<{ productId?: string }>();
  const resolvedProductId = productId ?? '';
  const { data: product, isLoading: productLoading } = useProduct(resolvedProductId);
  const { data: cartsData, isLoading: cartsLoading } = useCarts({ page: 1, limit: 100 });
  const createCart = useCreateCart();
  const addCartItem = useAddCartItem();

  const [newCartName, setNewCartName] = useState('');
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [selectedCartId, setSelectedCartId] = useState<string | null>(null);

  const activeCarts = useMemo(
    () => (cartsData?.data ?? []).filter((cart) => cart.status === 'active'),
    [cartsData?.data],
  );

  const isSubmitting = createCart.isPending || addCartItem.isPending;

  const finishAddToCart = async (cart: Cart) => {
    setSelectedCartId(cart.cartId);

    try {
      await addCartItem.mutateAsync({
        cartId: cart.cartId,
        productId: resolvedProductId,
        quantity: 1,
      });

      Alert.alert(
        'Added to Cart',
        `${product?.name ?? 'This product'} was added to ${cart.name}.`,
        [
          {
            text: 'Keep Browsing',
            onPress: () => router.back(),
          },
          {
            text: 'View Cart',
            onPress: () => router.replace(`/cart/${cart.cartId}`),
          },
        ],
      );
    } catch (err: any) {
      Alert.alert('Error', err?.message || 'Failed to add item to cart');
    } finally {
      setSelectedCartId(null);
    }
  };

  const handleCreateCart = async () => {
    const trimmedName = newCartName.trim();
    if (!trimmedName) {
      Alert.alert('Cart Name Required', 'Enter a name for the new cart.');
      return;
    }

    try {
      const cart = await createCart.mutateAsync({ name: trimmedName });
      setNewCartName('');
      setShowCreateForm(false);
      await finishAddToCart(cart);
    } catch (err: any) {
      Alert.alert('Error', err?.message || 'Failed to create cart');
    }
  };

  if (!resolvedProductId) {
    return (
      <>
        <Stack.Screen options={{ title: 'Add to Cart' }} />
        <View style={[styles.center, { backgroundColor: theme.colors.background }]}>
          <EmptyState title="Product Not Found" description="Pick a product before adding to cart." />
        </View>
      </>
    );
  }

  const showLoadingState = productLoading || cartsLoading;

  return (
    <>
      <Stack.Screen options={{ title: 'Add to Cart' }} />
      <KeyboardAvoidingView
        style={[styles.flex, { backgroundColor: theme.colors.background }]}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        {showLoadingState ? (
          <View style={styles.center}>
            <ActivityIndicator size="large" color={theme.colors.primary} />
          </View>
        ) : (
          <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
            <Card style={styles.productCard}>
              <View style={[styles.productIcon, { backgroundColor: theme.colors.primary + '12' }]}>
                <Package size={22} color={theme.colors.primary} />
              </View>
              <View style={styles.productCopy}>
                <Text style={[typography.captionMedium, { color: theme.colors.textSecondary }]}>
                  Add product
                </Text>
                <Text style={[typography.bodySemibold, { color: theme.colors.text }]}>
                  {product?.name ?? 'Selected product'}
                </Text>
              </View>
            </Card>

            <View style={styles.sectionHeader}>
              <View>
                <Text style={[typography.h3, { color: theme.colors.text }]}>Choose a cart</Text>
                <Text style={[typography.caption, { color: theme.colors.textSecondary }]}>
                  Select an active cart for this item.
                </Text>
              </View>
              {!showCreateForm && (
                <TouchableOpacity
                  onPress={() => setShowCreateForm(true)}
                  disabled={isSubmitting}
                  style={styles.inlineAction}
                >
                  <Plus size={16} color={theme.colors.primary} />
                  <Text style={[typography.captionMedium, { color: theme.colors.primary }]}>
                    New cart
                  </Text>
                </TouchableOpacity>
              )}
            </View>

            {showCreateForm && (
              <Card style={styles.createCard}>
                <Input
                  label="Cart Name"
                  value={newCartName}
                  onChangeText={setNewCartName}
                  placeholder="Weekly groceries"
                  autoFocus
                />
                <View style={styles.createActions}>
                  <Button
                    title="Cancel"
                    variant="ghost"
                    onPress={() => {
                      setShowCreateForm(false);
                      setNewCartName('');
                    }}
                    disabled={isSubmitting}
                    style={styles.createButton}
                  />
                  <Button
                    title="Create and Add"
                    onPress={handleCreateCart}
                    loading={createCart.isPending}
                    disabled={addCartItem.isPending}
                    style={styles.createButton}
                  />
                </View>
              </Card>
            )}

            {activeCarts.length === 0 ? (
              <EmptyState
                icon={<ShoppingCart size={48} color={theme.colors.textTertiary} />}
                title="No Active Carts"
                description="Create a cart here and we'll add this product right away."
              />
            ) : (
              <View style={styles.cartList}>
                {activeCarts.map((cart) => {
                  const isCurrentCartLoading = addCartItem.isPending && selectedCartId === cart.cartId;

                  return (
                    <TouchableOpacity
                      key={cart.cartId}
                      onPress={() => finishAddToCart(cart)}
                      activeOpacity={0.75}
                      disabled={isSubmitting}
                    >
                      <Card
                        style={
                          [
                            styles.cartCard,
                            {
                              borderColor:
                                selectedCartId === cart.cartId
                                  ? theme.colors.primary
                                  : theme.colors.border,
                            },
                          ] as any
                        }
                      >
                        <View style={styles.cartCardRow}>
                          <View
                            style={[
                              styles.cartIcon,
                              { backgroundColor: theme.colors.primary + '12' },
                            ]}
                          >
                            <ShoppingCart size={18} color={theme.colors.primary} />
                          </View>
                          <View style={styles.cartCopy}>
                            <Text style={[typography.bodyMedium, { color: theme.colors.text }]}>
                              {cart.name}
                            </Text>
                            <Text
                              style={[typography.caption, { color: theme.colors.textSecondary }]}
                            >
                              Tap to add this product
                            </Text>
                          </View>
                          {isCurrentCartLoading ? (
                            <ActivityIndicator size="small" color={theme.colors.primary} />
                          ) : (
                            <View
                              style={[
                                styles.checkBadge,
                                {
                                  borderColor:
                                    selectedCartId === cart.cartId
                                      ? theme.colors.primary
                                      : theme.colors.border,
                                },
                              ]}
                            >
                              <Check size={16} color={theme.colors.primary} />
                            </View>
                          )}
                        </View>
                      </Card>
                    </TouchableOpacity>
                  );
                })}
              </View>
            )}

            <Button
              title="Cancel"
              variant="outline"
              onPress={() => router.back()}
              disabled={isSubmitting}
              fullWidth
            />
          </ScrollView>
        )}
      </KeyboardAvoidingView>
    </>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  content: {
    padding: spacing['2xl'],
    gap: spacing.lg,
  },
  productCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  productIcon: {
    width: 44,
    height: 44,
    borderRadius: radius.lg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  productCopy: {
    flex: 1,
    gap: 2,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  inlineAction: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  createCard: {
    gap: spacing.md,
  },
  createActions: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  createButton: {
    flex: 1,
  },
  cartList: {
    gap: spacing.sm,
  },
  cartCard: {
    borderWidth: 1,
    ...shadows.sm,
  },
  cartCardRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  cartIcon: {
    width: 40,
    height: 40,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cartCopy: {
    flex: 1,
    gap: 2,
  },
  checkBadge: {
    width: 30,
    height: 30,
    borderRadius: radius.full,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
