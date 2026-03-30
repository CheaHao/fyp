import React, { useState } from 'react';
import { Image, Text, TouchableOpacity, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Heart, Lightbulb, Package, TrendingDown, TrendingUp } from 'lucide-react-native';
import { Card, Badge } from '@/components/ui';
import { formatPrice, resolveImageUri } from '@/lib/utils';
import type { SaraBasketProduct } from '@/types';

interface SaraProductCardProps {
  product: SaraBasketProduct;
}

function TrendBadge({ direction, pctChange }: { direction: string; pctChange: number }) {
  if (direction === 'stable') return null;

  const isDown = direction === 'down';
  const Icon = isDown ? TrendingDown : TrendingUp;
  const color = isDown ? '#22C55E' : '#EF4444';
  const bg = isDown ? 'bg-emerald-500/15' : 'bg-red-500/15';
  const textColor = isDown
    ? 'text-emerald-600 dark:text-emerald-400'
    : 'text-red-500 dark:text-red-400';
  const label = `${isDown ? '↓' : '↑'} ${Math.abs(pctChange).toFixed(1)}%`;

  return (
    <View className={`flex-row items-center gap-1 px-2 py-[3px] rounded-full ${bg}`}>
      <Icon size={11} color={color} />
      <Text className={`text-[11px] leading-[14px] font-semibold ${textColor}`}>{label}</Text>
    </View>
  );
}

export function SaraProductCard({ product }: SaraProductCardProps) {
  const router = useRouter();
  const [imgError, setImgError] = useState(false);
  const resolvedUri = resolveImageUri(product.imageUrl);

  const handlePress = () => {
    router.push(`/product/${product.productId}`);
  };

  return (
    <TouchableOpacity onPress={handlePress} activeOpacity={0.8}>
      <Card style={{ marginBottom: 12 }}>
        {/* Top row: image + info */}
        <View className="flex-row gap-3">
          {/* Product image */}
          <View className="w-[72px] h-[72px] rounded-xl bg-gray-50 dark:bg-slate-800 items-center justify-center overflow-hidden">
            {resolvedUri && !imgError ? (
              <Image
                source={{ uri: resolvedUri }}
                className="w-[85%] h-[85%]"
                resizeMode="contain"
                onError={() => setImgError(true)}
              />
            ) : (
              <Package size={28} color="#9CA3AF" />
            )}
          </View>

          {/* Info */}
          <View className="flex-1">
            {/* Category + SARA badge */}
            <View className="flex-row items-center gap-1 mb-[2px] flex-wrap">
              <View className="flex-row items-center gap-[3px] px-2 py-[2px] rounded-full bg-[#E91E63]/15">
                <Heart size={9} color="#E91E63" fill="#E91E63" />
                <Text className="text-[10px] leading-[13px] font-bold text-[#E91E63]">SARA</Text>
              </View>
              {product.categoryName ? (
                <Badge label={product.categoryName} variant="default" />
              ) : null}
              {product.priceTrend ? (
                <TrendBadge
                  direction={product.priceTrend.direction}
                  pctChange={product.priceTrend.pctChange}
                />
              ) : null}
            </View>

            {/* Name + brand */}
            <Text
              numberOfLines={2}
              className="text-[14px] leading-[19px] font-semibold text-gray-900 dark:text-gray-50"
            >
              {product.name}
            </Text>
            {product.brand ? (
              <Text className="text-[12px] leading-[16px] text-gray-400 dark:text-gray-500 mt-[1px]">
                {product.brand}
              </Text>
            ) : null}
          </View>
        </View>

        {/* Price */}
        <View className="mt-3 flex-row items-baseline gap-2">
          <Text className="text-[20px] leading-[26px] font-bold text-primary-500 dark:text-primary-400">
            {formatPrice(product.price)}
          </Text>
          <Text className="text-[12px] leading-[16px] text-gray-500 dark:text-gray-400">
            at {product.supermarketName}
          </Text>
        </View>

        {/* Reasoning */}
        {product.reasons.length > 0 ? (
          <View className="mt-2 pt-2 border-t border-gray-100 dark:border-slate-800">
            {product.reasons.map((reason, idx) => (
              <View key={idx} className="flex-row items-start gap-[6px] mb-[5px]">
                <Lightbulb size={12} color="#F59E0B" style={{ marginTop: 2 }} />
                <Text className="text-[12px] leading-[17px] text-gray-600 dark:text-gray-400 flex-1">
                  {reason}
                </Text>
              </View>
            ))}
          </View>
        ) : null}
      </Card>
    </TouchableOpacity>
  );
}
