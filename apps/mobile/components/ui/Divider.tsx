import React from 'react';
import { View, type ViewStyle } from 'react-native';
import { useTheme } from '@/lib/theme';
import { spacing } from '@/lib/theme';

interface DividerProps {
  style?: ViewStyle;
}

export function Divider({ style }: DividerProps) {
  const theme = useTheme();
  return (
    <View
      style={[
        {
          height: 1,
          backgroundColor: theme.colors.border,
          marginVertical: spacing.md,
        },
        style,
      ]}
    />
  );
}
