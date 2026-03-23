import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { useTheme } from '@/lib/theme';
import { typography, spacing, radius } from '@/lib/theme';

type BadgeVariant = 'default' | 'success' | 'warning' | 'destructive' | 'primary';

interface BadgeProps {
  label: string;
  variant?: BadgeVariant;
}

export function Badge({ label, variant = 'default' }: BadgeProps) {
  const theme = useTheme();

  const bg: Record<BadgeVariant, string> = {
    default: theme.colors.surface,
    success: theme.colors.success + '20',
    warning: theme.colors.warning + '20',
    destructive: theme.colors.destructive + '20',
    primary: theme.colors.primary + '20',
  };

  const fg: Record<BadgeVariant, string> = {
    default: theme.colors.textSecondary,
    success: theme.colors.success,
    warning: theme.colors.warning,
    destructive: theme.colors.destructive,
    primary: theme.colors.primary,
  };

  return (
    <View style={[styles.badge, { backgroundColor: bg[variant] }]}>
      <Text style={[typography.small, { color: fg[variant] }]}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
    borderRadius: radius.full,
    alignSelf: 'flex-start',
  },
});
