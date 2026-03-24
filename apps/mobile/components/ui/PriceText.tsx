import React from 'react';
import { Text, type TextStyle } from 'react-native';
import { useTheme } from '@/lib/theme';
import { formatPrice, formatPriceChange } from '@/lib/utils';

interface PriceTextProps {
  amount: number;
  size?: 'sm' | 'md' | 'lg';
  style?: TextStyle;
}

const sizeClasses = {
  sm: 'text-base leading-[22px] font-bold',
  md: 'text-[20px] leading-[26px] font-bold',
  lg: 'text-[28px] leading-[34px] font-bold',
};

export function PriceText({ amount, size = 'md', style }: PriceTextProps) {
  return (
    <Text className={`${sizeClasses[size]} text-gray-900 dark:text-gray-50`} style={style}>
      {formatPrice(amount)}
    </Text>
  );
}

interface PriceChangeProps {
  change: number;
  style?: TextStyle;
}

export function PriceChangeText({ change, style }: PriceChangeProps) {
  const theme = useTheme();
  const { text, isPositive } = formatPriceChange(change);
  const color = isPositive ? theme.colors.priceDown : theme.colors.priceUp;

  return (
    <Text className="text-[13px] leading-[18px] font-medium" style={[{ color }, style]}>
      {text}
    </Text>
  );
}
