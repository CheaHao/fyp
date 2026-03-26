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
  Image,
} from 'react-native';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { ChevronDown, ChevronUp, Package, Plus, ShoppingCart } from 'lucide-react-native';
import { useTheme, typography, spacing, radius, shadows } from '@/lib/theme';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useProduct } from '@/hooks/use-products';
import { useAddCartItem, useCart, useCarts, useCreateCart } from '@/hooks/use-carts';
import { Button, Card, EmptyState, Input } from '@/components/ui';
import type { Cart } from '@/types';

function CartItemPreviewRow({ productId, quantity }: { productId: string; quantity: number }) {
  const theme = useTheme();
  const { data: product, isLoading } = useProduct(productId);

  if (isLoading) {
    return (
      <View style={styles.itemRow}>
        <View style={styles.itemNamePlaceholder} />
        <ActivityIndicator size="small" color={theme.colors.primary} />
      </View>
    );
  }

  return (
    <View style={styles.itemRow}>
      <Text
        numberOfLines={1}
        style={[typography.captionMedium, { color: theme.colors.text, flex: 1 }]}
      >
        {product?.name ?? 'Product'}
      </Text>
      <Text style={[typography.caption, { color: theme.colors.textSecondary }]}>x{quantity}</Text>
    </View>
  );
}

function CartItemsPreview({ cartId }: { cartId: string }) {
  const theme = useTheme();
  const { data: cart, isLoading } = useCart(cartId);
  const items = cart?.items ?? [];

  if (isLoading) {
    return (
      <View style={styles.itemsLoading}>
        <ActivityIndicator size="small" color={theme.colors.primary} />
      </View>
    );
  }

  if (items.length === 0) {
    return (
      <Text style={[typography.caption, { color: theme.colors.textSecondary }]}>
        No products in this cart yet.
      </Text>
    );
  }

  return (
    <View style={styles.itemsList}>
      {items.map((item) => (
        <CartItemPreviewRow
          key={item.cartItemId}
          productId={item.productId}
          quantity={item.quantity}
        />
      ))}
    </View>
  );
}

export default function AddToCartModal() {
  const theme = useTheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { productId } = useLocalSearchParams<{ productId?: string }>();
  const resolvedProductId = productId ?? '';
  const { data: product, isLoading: productLoading } = useProduct(resolvedProductId);
  const { data: cartsData, isLoading: cartsLoading } = useCarts({ page: 1, limit: 100 });
  const createCart = useCreateCart();
  const addCartItem = useAddCartItem();

  const [newCartName, setNewCartName] = useState('');
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [selectedCartId, setSelectedCartId] = useState<string | null>(null);
  const [expandedCartId, setExpandedCartId] = useState<string | null>(null);
  const [productImageError, setProductImageError] = useState(false);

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
          <EmptyState
            title="Product Not Found"
            description="Pick a product before adding to cart."
          />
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
          <ScrollView
            contentContainerStyle={[
              styles.content,
              { paddingBottom: spacing['4xl'] + insets.bottom },
            ]}
            keyboardShouldPersistTaps="handled"
          >
            <View style={[styles.sheetHandle, { backgroundColor: theme.colors.border }]} />

            <View style={styles.sheetIntro}>
              <Text style={[typography.captionMedium, { color: theme.colors.primary }]}>
                Add to cart
              </Text>
              <Text style={[styles.sheetTitle, { color: theme.colors.text }]}>Choose a cart</Text>
              <Text style={[typography.caption, { color: theme.colors.textSecondary }]}>
                Review the selected product, then add it to one of your active carts.
              </Text>
            </View>

            <Card
              style={[
                styles.productCard,
                {
                  backgroundColor: theme.colors.surface,
                  borderColor: theme.colors.borderLight,
                },
              ]}
            >
              <View style={[styles.productIcon, { backgroundColor: theme.colors.background }]}>
                {product?.imageUrl && !productImageError ? (
                  <Image
                    source={{ uri: product.imageUrl }}
                    style={styles.productImage}
                    resizeMode="contain"
                    onError={() => setProductImageError(true)}
                  />
                ) : (
                  <Package size={22} color={theme.colors.primary} />
                )}
              </View>
              <View style={styles.productCopy}>
                <Text style={[typography.small, { color: theme.colors.textSecondary }]}>
                  Selected product
                </Text>
                <Text style={[styles.productName, { color: theme.colors.text }]}>
                  {product?.name ?? 'Selected product'}
                </Text>
                {product?.brand ? (
                  <Text style={[typography.caption, { color: theme.colors.textSecondary }]}>
                    {product.brand}
                  </Text>
                ) : null}
              </View>
            </Card>

            <View style={styles.sectionHeader}>
              <View style={styles.sectionCopy}>
                <Text style={[typography.caption, { color: theme.colors.textSecondary }]}>
                  Active carts
                </Text>
                <Text style={[typography.h3, { color: theme.colors.text }]}>Choose a cart</Text>
                <Text style={[typography.caption, { color: theme.colors.textSecondary }]}>
                  Select one and add this item right away.
                </Text>
              </View>
              {!showCreateForm && (
                <TouchableOpacity
                  onPress={() => setShowCreateForm(true)}
                  disabled={isSubmitting}
                  style={[
                    styles.inlineAction,
                    {
                      backgroundColor: theme.colors.primary + '12',
                      borderColor: theme.colors.primary + '20',
                    },
                  ]}
                >
                  <Plus size={16} color={theme.colors.primary} />
                  <Text style={[typography.captionMedium, { color: theme.colors.primary }]}>
                    New cart
                  </Text>
                </TouchableOpacity>
              )}
            </View>

            {showCreateForm && (
              <Card
                style={[
                  styles.createCard,
                  {
                    backgroundColor: theme.colors.surface,
                    borderColor: theme.colors.borderLight,
                  },
                ]}
              >
                <View style={styles.createHeader}>
                  <Text style={[typography.caption, { color: theme.colors.textSecondary }]}>
                    New cart
                  </Text>
                  <Text style={[typography.bodySemibold, { color: theme.colors.text }]}>
                    Create and add in one step
                  </Text>
                </View>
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
                  const isExpanded = expandedCartId === cart.cartId;
                  const isCurrentCartLoading =
                    addCartItem.isPending && selectedCartId === cart.cartId;

                  return (
                    <Card
                      key={cart.cartId}
                      style={
                        [
                          styles.cartCard,
                          {
                            borderColor: isExpanded
                              ? theme.colors.primary
                              : theme.colors.borderLight,
                            backgroundColor: isExpanded
                              ? theme.colors.primary + '08'
                              : theme.colors.background,
                          },
                        ] as any
                      }
                    >
                      <TouchableOpacity
                        onPress={() =>
                          setExpandedCartId((current) =>
                            current === cart.cartId ? null : cart.cartId,
                          )
                        }
                        activeOpacity={0.75}
                        disabled={isSubmitting}
                        style={styles.cartCardRow}
                      >
                        <View style={styles.cartCopy}>
                          <Text style={[typography.small, { color: theme.colors.textSecondary }]}>
                            Active cart
                          </Text>
                          <Text style={[styles.cartName, { color: theme.colors.text }]}>
                            {cart.name}
                          </Text>
                          <Text style={[typography.caption, { color: theme.colors.textSecondary }]}>
                            {isExpanded ? 'Cart items below' : 'Tap to review cart items'}
                          </Text>
                        </View>
                        <View
                          style={[
                            styles.cartChevronWrap,
                            {
                              backgroundColor: isExpanded
                                ? theme.colors.primary + '14'
                                : theme.colors.surface,
                            },
                          ]}
                        >
                          {isExpanded ? (
                            <ChevronUp size={18} color={theme.colors.primary} />
                          ) : (
                            <ChevronDown size={18} color={theme.colors.primary} />
                          )}
                        </View>
                      </TouchableOpacity>

                      {isExpanded ? (
                        <View
                          style={[
                            styles.expandedSection,
                            { borderTopColor: theme.colors.borderLight },
                          ]}
                        >
                          <Text style={[typography.small, { color: theme.colors.textSecondary }]}>
                            Current items
                          </Text>
                          <CartItemsPreview cartId={cart.cartId} />
                          <Button
                            title="Add to This Cart"
                            onPress={() => finishAddToCart(cart)}
                            loading={isCurrentCartLoading}
                            disabled={isSubmitting}
                            size="lg"
                            fullWidth
                            style={{ height: 60 }}
                          />
                        </View>
                      ) : null}
                    </Card>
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
  sheetHandle: {
    width: 48,
    height: 5,
    borderRadius: radius.full,
    alignSelf: 'center',
    marginTop: spacing.xs,
  },
  sheetIntro: {
    gap: spacing.xs,
  },
  sheetTitle: {
    fontSize: 24,
    lineHeight: 30,
    fontWeight: '700',
  },
  productCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.md,
    borderWidth: 1,
  },
  productIcon: {
    width: 56,
    height: 56,
    borderRadius: radius.lg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  productImage: {
    width: '100%',
    height: '100%',
  },
  productCopy: {
    flex: 1,
    gap: spacing.xs,
  },
  productName: {
    fontSize: 18,
    lineHeight: 24,
    fontWeight: '700',
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  sectionCopy: {
    flex: 1,
    gap: 2,
  },
  inlineAction: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    borderWidth: 1,
    borderRadius: radius.full,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  createCard: {
    gap: spacing.md,
    borderWidth: 1,
  },
  createHeader: {
    gap: 2,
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
  cartCopy: {
    flex: 1,
    gap: 2,
  },
  cartName: {
    fontSize: 17,
    lineHeight: 22,
    fontWeight: '600',
  },
  cartChevronWrap: {
    width: 32,
    height: 32,
    borderRadius: radius.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  expandedSection: {
    borderTopWidth: 1,
    marginTop: spacing.sm,
    paddingTop: spacing.sm,
    gap: spacing.sm,
  },
  itemsLoading: {
    alignItems: 'center',
    paddingVertical: spacing.sm,
  },
  itemsList: {
    gap: spacing.xs,
  },
  itemRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  itemNamePlaceholder: {
    flex: 1,
    height: 12,
    borderRadius: 999,
    backgroundColor: '#E5E7EB',
    marginRight: spacing.sm,
  },
});
