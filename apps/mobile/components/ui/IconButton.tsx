import React from 'react';
import { TouchableOpacity, type ViewStyle } from 'react-native';
import { useTheme } from '@/lib/theme';
import { radius } from '@/lib/theme';

interface IconButtonProps {
  icon: React.ReactNode;
  onPress: () => void;
  size?: number;
  variant?: 'default' | 'surface' | 'primary';
  style?: ViewStyle;
}

export function IconButton({
  icon,
  onPress,
  size = 40,
  variant = 'default',
  style,
}: IconButtonProps) {
  const theme = useTheme();

  const bg =
    variant === 'primary'
      ? theme.colors.primary + '15'
      : variant === 'surface'
        ? theme.colors.surface
        : 'transparent';

  return (
    <TouchableOpacity
      onPress={onPress}
      activeOpacity={0.7}
      hitSlop={8}
      style={[
        {
          width: size,
          height: size,
          borderRadius: radius.md,
          backgroundColor: bg,
          alignItems: 'center',
          justifyContent: 'center',
        },
        style,
      ]}
    >
      {icon}
    </TouchableOpacity>
  );
}
