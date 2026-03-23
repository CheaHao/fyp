import React from 'react';
import { Text, type TextStyle } from 'react-native';
import { useTheme } from '@/lib/theme';
import { typography } from '@/lib/theme';
import { formatPrice, formatPriceChange } from '@/lib/utils';

interface PriceTextProps {
  amount: number;
  size?: 'sm' | 'md' | 'lg';
  style?: TextStyle;
}

export function PriceText({ amount, size = 'md', style }: PriceTextProps) {
  const theme = useTheme();
  const fontStyle =
    size === 'sm'
      ? typography.priceSmall
      : size === 'lg'
        ? { fontSize: 28, fontWeight: '700' as const, lineHeight: 34 }
        : typography.price;

  return (
    <Text style={[fontStyle, { color: theme.colors.text }, style]}>{formatPrice(amount)}</Text>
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

  return <Text style={[typography.captionMedium, { color }, style]}>{text}</Text>;
}
