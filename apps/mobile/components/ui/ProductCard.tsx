import React, { useState } from 'react';
import { View, Text, Image } from 'react-native';
import { Package, Heart } from 'lucide-react-native';
import { useTheme } from '@/lib/theme';
import { formatPrice, resolveImageUri } from '@/lib/utils';

interface ProductCardProps {
  imageUrl?: string | null;
  emoji?: string;
  name: string;
  categoryName?: string | null;
  price?: string | number | null;
  isAidEligible?: boolean;
  cardWidth: number;
}

export function ProductCard({
  imageUrl,
  emoji,
  name,
  categoryName,
  price,
  isAidEligible,
  cardWidth,
}: ProductCardProps) {
  const theme = useTheme();
  const priceStr = price != null && price !== '' ? formatPrice(price) : null;
  const [imgError, setImgError] = useState(false);
  const resolvedUri = resolveImageUri(imageUrl);

  return (
    <View className="rounded-2xl overflow-hidden border border-gray-200 bg-white shadow-md">
      {isAidEligible && (
        <View className="absolute top-2 left-2 z-10 flex-row items-center gap-[3px] px-2 py-[3px] rounded-full bg-[#E91E63]">
          <Heart size={10} color="#fff" fill="#fff" />
          <Text className="text-white text-[10px] font-bold">MyKasih</Text>
        </View>
      )}
      <View
        className="w-full items-center justify-center bg-white"
        style={{ height: cardWidth * 0.85 }}
      >
        {resolvedUri && !imgError ? (
          <Image
            source={{ uri: resolvedUri }}
            className="w-[80%] h-[80%]"
            resizeMode="contain"
            onError={() => setImgError(true)}
          />
        ) : emoji ? (
          <Text className="text-[56px]">{emoji}</Text>
        ) : (
          <Package size={36} color={theme.colors.primary + '40'} />
        )}
      </View>
      <View className="px-3 py-2 gap-[2px] bg-[#F8F9FA]">
        {categoryName ? (
          <Text
            numberOfLines={1}
            className="text-[11px] leading-[14px] text-gray-400 dark:text-gray-500"
          >
            {categoryName}
          </Text>
        ) : null}
        <Text
          numberOfLines={2}
          className="text-[13px] leading-[18px] text-gray-900 dark:text-gray-50"
        >
          {name}
        </Text>
        {priceStr ? (
          <Text className="text-base leading-[22px] font-bold text-primary-500 dark:text-primary-400 mt-1">
            {priceStr}
          </Text>
        ) : null}
      </View>
    </View>
  );
}
