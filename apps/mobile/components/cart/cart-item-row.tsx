import React, { useMemo, useState } from 'react';
import { View, Text, TouchableOpacity, Image, Alert, ActivityIndicator, StyleSheet } from 'react-native';
import { useRouter } from 'expo-router';
import { Package, Trash2 } from 'lucide-react-native';
import { useTheme, typography, spacing, radius } from '@/lib/theme';
import { useRemoveCartItem, useUpdateCartItem } from '@/hooks/use-carts';
import { useCategories } from '@/hooks/use-categories';
import { Card, Button } from '@/components/ui';
import { useProduct } from '@/hooks/use-products';
import { API_BASE_URL } from '@/lib/constants';
import type { CartItem } from '@/types';

interface CartItemRowProps {
  cartId: string;
  item: CartItem;
  categoryName?: string | null;
}

function resolveImageUri(value: string | null | undefined) {
  if (!value) return null;
  const trimmed = value.trim();
  if (!trimmed) return null;
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  const base = API_BASE_URL.replace(/\/$/, '');
  const path = trimmed.startsWith('/') ? trimmed : `/${trimmed}`;
  return `${base}${path}`;
}

export function CartItemRow({ cartId, item, categoryName }: CartItemRowProps) {
  const theme = useTheme();
  const router = useRouter();
  const { data: product } = useProduct(item.productId);
  const { data: categoriesData } = useCategories();
  const updateItem = useUpdateCartItem();
  const removeItem = useRemoveCartItem();
  const [imageFailed, setImageFailed] = useState(false);

  const derivedCategoryName = useMemo(() => {
    const categoryId = product?.categoryId;
    if (!categoryId || !categoriesData?.data) return null;
    return categoriesData.data.find((category) => category.categoryId === categoryId)?.categoryName ?? null;
  }, [categoriesData?.data, product?.categoryId]);

  const displayCategoryName = categoryName ?? derivedCategoryName;
  const productImageUrl = resolveImageUri(product?.imageUrl);

  const handleDelete = () => {
    Alert.alert('Remove Product', `Remove ${product?.name ?? 'this item'} from the cart?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Remove',
        style: 'destructive',
        onPress: () => removeItem.mutate({ cartId, itemId: item.cartItemId }),
      },
    ]);
  };

  return (
    <Card
      style={{
        padding: 14,
        borderRadius: 18,
        borderColor: theme.colors.borderLight,
      }}
      elevated
    >
      <TouchableOpacity
        activeOpacity={0.75}
        onPress={() => router.push(`/product/${item.productId}`)}
      >
        <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: spacing.md }}>
          <View
            style={{
              width: 56,
              height: 56,
              borderRadius: radius.lg,
              backgroundColor: theme.colors.surface,
              alignItems: 'center',
              justifyContent: 'center',
              overflow: 'hidden',
              borderWidth: 1,
              borderColor: theme.colors.borderLight,
              flexShrink: 0,
            }}
          >
            {productImageUrl && !imageFailed ? (
              <Image
                source={{ uri: productImageUrl }}
                style={{ width: '100%', height: '100%' }}
                resizeMode="cover"
                onError={() => setImageFailed(true)}
              />
            ) : (
              <Package size={20} color={theme.colors.textTertiary} />
            )}
          </View>

          <View style={{ flex: 1, minWidth: 0, gap: 6 }}>
            <Text
              numberOfLines={2}
              style={[
                typography.bodySemibold,
                { color: theme.colors.text, fontSize: 14, lineHeight: 19 },
              ]}
            >
              {product?.name ?? 'Product'}
            </Text>
            <View
              style={{
                flexDirection: 'row',
                flexWrap: 'wrap',
                gap: spacing.xs,
              }}
            >
              <View
                style={{
                  alignSelf: 'flex-start',
                  paddingHorizontal: 8,
                  paddingVertical: 4,
                  borderRadius: 999,
                  backgroundColor: theme.colors.surface,
                  borderWidth: 1,
                  borderColor: theme.colors.border,
                }}
              >
                <Text
                  numberOfLines={1}
                  style={[typography.small, { color: theme.colors.textSecondary }]}
                >
                  {displayCategoryName ?? 'Uncategorized'}
                </Text>
              </View>
              <View
                style={{
                  alignSelf: 'flex-start',
                  paddingHorizontal: 8,
                  paddingVertical: 4,
                  borderRadius: 999,
                  backgroundColor: theme.colors.primary + '10',
                }}
              >
                <Text style={[typography.small, { color: theme.colors.primary }]}>
                  Compare-ready
                </Text>
              </View>
            </View>
          </View>

          <TouchableOpacity
            onPress={handleDelete}
            hitSlop={8}
            disabled={removeItem.isPending}
            style={{
              width: 34,
              height: 34,
              borderRadius: radius.full,
              alignItems: 'center',
              justifyContent: 'center',
              backgroundColor: theme.colors.destructive + '10',
              borderWidth: 1,
              borderColor: theme.colors.destructive + '18',
              flexShrink: 0,
            }}
          >
            {removeItem.isPending ? (
              <ActivityIndicator size="small" color={theme.colors.destructive} />
            ) : (
              <Trash2 size={18} color={theme.colors.destructive} />
            )}
          </TouchableOpacity>
        </View>
      </TouchableOpacity>

      <View
        style={{
          flexDirection: 'row',
          justifyContent: 'space-between',
          alignItems: 'center',
          marginTop: spacing.md,
          paddingTop: spacing.sm,
          borderTopWidth: StyleSheet.hairlineWidth,
          borderTopColor: theme.colors.borderLight,
          gap: spacing.md,
        }}
      >
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text style={[typography.small, { color: theme.colors.textTertiary }]}>Quantity</Text>
          <Text style={[typography.caption, { color: theme.colors.textSecondary, marginTop: 2 }]}>
            Adjust before comparing
          </Text>
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
          <Button
            title="-"
            variant="outline"
            size="sm"
            disabled={item.quantity <= 1 || updateItem.isPending}
            onPress={() =>
              updateItem.mutate({
                cartId,
                itemId: item.cartItemId,
                quantity: item.quantity - 1,
              })
            }
            style={{ width: 34, paddingHorizontal: 0, height: 34 }}
            textStyle={{ fontSize: 18, lineHeight: 18 }}
          />
          <View
            style={{
              minWidth: 44,
              height: 34,
              paddingHorizontal: 10,
              borderRadius: radius.md,
              borderWidth: 1,
              borderColor: theme.colors.border,
              backgroundColor: theme.colors.surface,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Text style={[typography.captionMedium, { color: theme.colors.text }]}>
              x{item.quantity}
            </Text>
          </View>
          <Button
            title="+"
            variant="outline"
            size="sm"
            disabled={updateItem.isPending}
            onPress={() =>
              updateItem.mutate({
                cartId,
                itemId: item.cartItemId,
                quantity: item.quantity + 1,
              })
            }
            style={{ width: 34, paddingHorizontal: 0, height: 34 }}
            textStyle={{ fontSize: 18, lineHeight: 18 }}
          />
        </View>
      </View>
    </Card>
  );
}
