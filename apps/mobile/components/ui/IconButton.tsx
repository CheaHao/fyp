import React from 'react';
import { TouchableOpacity, type StyleProp, type ViewStyle } from 'react-native';

interface IconButtonProps {
  icon: React.ReactNode;
  onPress: () => void;
  size?: number;
  variant?: 'default' | 'surface' | 'primary';
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
}

const variantClasses = {
  default: 'bg-transparent',
  surface: 'bg-gray-50 dark:bg-slate-800',
  primary: 'bg-primary-500/[0.15] dark:bg-primary-400/[0.15]',
};

export function IconButton({
  icon,
  onPress,
  size = 40,
  variant = 'default',
  disabled = false,
  style,
}: IconButtonProps) {
  return (
    <TouchableOpacity
      onPress={onPress}
      disabled={disabled}
      activeOpacity={0.7}
      hitSlop={8}
      className={`rounded-lg items-center justify-center ${variantClasses[variant]} ${disabled ? 'opacity-50' : ''}`}
      style={[{ width: size, height: size }, style]}
    >
      {icon}
    </TouchableOpacity>
  );
}
