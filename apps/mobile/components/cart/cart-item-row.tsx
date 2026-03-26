import React, { useMemo, useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  Image,
  Alert,
  ActivityIndicator,
  StyleSheet,
} from 'react-native';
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
    return (
      categoriesData.data.find((category) => category.categoryId === categoryId)?.categoryName ??
      null
    );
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
      style={[
        styles.card,
        {
          backgroundColor: theme.colors.surface,
          borderColor: theme.colors.borderLight,
        },
      ]}
      elevated
    >
      <View style={styles.topRow}>
        <TouchableOpacity
          activeOpacity={0.75}
          onPress={() => router.push(`/product/${item.productId}`)}
          style={styles.productPressable}
        >
          <View
            style={[
              styles.imageWrapper,
              {
                borderColor: theme.colors.borderLight,
                backgroundColor: theme.colors.surface,
              },
            ]}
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
          <View style={styles.productInfo}>
            <Text
              numberOfLines={2}
              style={[
                typography.bodySemibold,
                styles.productName,
                { color: theme.colors.text },
              ]}
            >
              {product?.name ?? 'Product'}
            </Text>
            {product?.brand ? (
              <Text
                numberOfLines={1}
                style={[
                  typography.caption,
                  styles.metaText,
                  { color: theme.colors.textSecondary },
                ]}
              >
                {product.brand}
              </Text>
            ) : null}
            {displayCategoryName ? (
              <Text
                numberOfLines={1}
                style={[
                  typography.caption,
                  styles.metaText,
                  { color: theme.colors.textTertiary },
                ]}
              >
                {displayCategoryName}
              </Text>
            ) : null}
          </View>
        </TouchableOpacity>
        <TouchableOpacity
          onPress={handleDelete}
          hitSlop={8}
          disabled={removeItem.isPending}
          style={[
            styles.deleteButton,
            {
              backgroundColor: theme.colors.destructive + '10',
              borderColor: theme.colors.destructive + '20',
            },
          ]}
        >
          {removeItem.isPending ? (
            <ActivityIndicator size="small" color={theme.colors.destructive} />
          ) : (
            <Trash2 size={18} color={theme.colors.destructive} />
          )}
        </TouchableOpacity>
      </View>

      <View
        style={[
          styles.quantityRow,
          { borderTopColor: theme.colors.borderLight },
        ]}
      >
        <View>
          <Text
            style={[typography.captionMedium, styles.quantityLabel, { color: theme.colors.textSecondary }]}
          >
            Quantity
          </Text>
          <Text style={[typography.bodySemibold, styles.quantityValue, { color: theme.colors.text }]}>
            {item.quantity}
          </Text>
        </View>
        <View
          style={[
            styles.quantityControls,
            {
              borderColor: theme.colors.border,
              backgroundColor: theme.colors.background,
            },
          ]}
        >
          <Button
            title="−"
            variant="ghost"
            size="sm"
            disabled={item.quantity <= 1 || updateItem.isPending}
            onPress={() =>
              updateItem.mutate({
                cartId,
                itemId: item.cartItemId,
                quantity: item.quantity - 1,
              })
            }
            style={[
              styles.adjustButton,
              {
                borderColor: theme.colors.border,
                backgroundColor: theme.colors.surface,
              },
            ]}
            textStyle={styles.adjustButtonText}
          />
          <View
            style={[
              styles.quantityBadge,
              {
                borderColor: theme.colors.border,
                backgroundColor: theme.colors.surface,
              },
            ]}
          >
            <Text style={[typography.bodySemibold, styles.quantityValue, { color: theme.colors.text }]}>
              {item.quantity}
            </Text>
          </View>
          <Button
            title="+"
            variant="ghost"
            size="sm"
            disabled={updateItem.isPending}
            onPress={() =>
              updateItem.mutate({
                cartId,
                itemId: item.cartItemId,
                quantity: item.quantity + 1,
              })
            }
            style={[
              styles.adjustButton,
              {
                borderColor: theme.colors.border,
                backgroundColor: theme.colors.surface,
              },
            ]}
            textStyle={styles.adjustButtonText}
          />
        </View>
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: {
    padding: spacing.md,
    borderRadius: radius.xl,
    borderWidth: 1,
    gap: spacing.sm,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.md,
  },
  productPressable: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    minHeight: 64,
  },
  imageWrapper: {
    width: 60,
    height: 60,
    borderRadius: radius.lg,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    borderWidth: 1,
  },
  productInfo: {
    flex: 1,
    minWidth: 0,
    gap: spacing.xs,
  },
  productName: {
    fontSize: 16,
    lineHeight: 22,
  },
  metaText: {
    fontSize: 12,
    lineHeight: 16,
  },
  deleteButton: {
    width: 36,
    height: 36,
    borderRadius: radius.full,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  quantityRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: spacing.sm,
    paddingTop: spacing.sm,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  quantityLabel: {
    fontSize: 12,
    letterSpacing: 0.4,
    textTransform: 'uppercase',
  },
  quantityValue: {
    fontSize: 18,
    lineHeight: 22,
  },
  quantityControls: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    padding: spacing.xs,
    borderWidth: 1,
    borderRadius: radius.md,
  },
  adjustButton: {
    width: 36,
    height: 36,
    borderRadius: radius.md,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 0,
  },
  adjustButtonText: {
    fontSize: 18,
    lineHeight: 18,
  },
  quantityBadge: {
    minWidth: 44,
    height: 36,
    borderRadius: radius.md,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
