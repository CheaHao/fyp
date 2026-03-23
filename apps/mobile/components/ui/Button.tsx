import React from 'react';
import {
  TouchableOpacity,
  Text,
  ActivityIndicator,
  StyleSheet,
  type ViewStyle,
  type TextStyle,
} from 'react-native';
import { useTheme } from '@/lib/theme';
import { typography, radius, spacing } from '@/lib/theme';

interface ButtonProps {
  title: string;
  onPress: () => void;
  variant?: 'primary' | 'secondary' | 'outline' | 'ghost' | 'destructive';
  size?: 'sm' | 'md' | 'lg';
  disabled?: boolean;
  loading?: boolean;
  style?: ViewStyle;
  textStyle?: TextStyle;
  fullWidth?: boolean;
}

export function Button({
  title,
  onPress,
  variant = 'primary',
  size = 'md',
  disabled = false,
  loading = false,
  style,
  textStyle,
  fullWidth = false,
}: ButtonProps) {
  const theme = useTheme();

  const variantStyles: Record<string, { bg: string; text: string; border?: string }> = {
    primary: { bg: theme.colors.primary, text: '#FFFFFF' },
    secondary: { bg: theme.colors.surface, text: theme.colors.text },
    outline: { bg: 'transparent', text: theme.colors.primary, border: theme.colors.border },
    ghost: { bg: 'transparent', text: theme.colors.text },
    destructive: { bg: theme.colors.destructive, text: '#FFFFFF' },
  };

  const sizeStyles: Record<string, { h: number; px: number; font: TextStyle }> = {
    sm: { h: 36, px: spacing.md, font: typography.buttonSmall },
    md: { h: 44, px: spacing.lg, font: typography.button },
    lg: { h: 52, px: spacing.xl, font: typography.button },
  };

  const v = variantStyles[variant];
  const s = sizeStyles[size];

  return (
    <TouchableOpacity
      onPress={onPress}
      disabled={disabled || loading}
      activeOpacity={0.7}
      style={[
        styles.base,
        {
          backgroundColor: v.bg,
          height: s.h,
          paddingHorizontal: s.px,
          borderRadius: radius.md,
          opacity: disabled ? 0.5 : 1,
          ...(v.border ? { borderWidth: 1, borderColor: v.border } : {}),
          ...(fullWidth ? { width: '100%' as unknown as number } : {}),
        },
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator size="small" color={v.text} />
      ) : (
        <Text style={[s.font, { color: v.text }, textStyle]}>{title}</Text>
      )}
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  base: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
});
