import React from 'react';
import {
  TouchableOpacity,
  Text,
  View,
  ActivityIndicator,
  type ViewStyle,
  type TextStyle,
} from 'react-native';

interface ButtonProps {
  title: string;
  onPress?: () => void;
  variant?: 'primary' | 'secondary' | 'outline' | 'ghost' | 'destructive';
  size?: 'sm' | 'md' | 'lg';
  disabled?: boolean;
  loading?: boolean;
  style?: ViewStyle;
  textStyle?: TextStyle;
  fullWidth?: boolean;
  icon?: React.ReactNode;
}

const variantClasses = {
  primary: 'bg-primary-500 dark:bg-primary-400',
  secondary: 'bg-gray-50 dark:bg-slate-800',
  outline: 'bg-transparent border border-gray-200 dark:border-slate-700',
  ghost: 'bg-transparent',
  destructive: 'bg-red-600 dark:bg-red-400',
};

const textVariantClasses = {
  primary: 'text-white',
  secondary: 'text-gray-900 dark:text-gray-50',
  outline: 'text-primary-500 dark:text-primary-400',
  ghost: 'text-gray-900 dark:text-gray-50',
  destructive: 'text-white',
};

const sizeClasses = {
  sm: 'h-9 px-3',
  md: 'h-11 px-4',
  lg: 'h-[52px] px-5',
};

const textSizeClasses = {
  sm: 'text-sm leading-[18px] font-semibold',
  md: 'text-base leading-[22px] font-semibold',
  lg: 'text-base leading-[22px] font-semibold',
};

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
  icon,
}: ButtonProps) {
  return (
    <TouchableOpacity
      onPress={onPress}
      disabled={disabled || loading}
      activeOpacity={0.7}
      className={`flex-row items-center justify-center rounded-lg ${variantClasses[variant]} ${sizeClasses[size]} ${disabled ? 'opacity-50' : ''} ${fullWidth ? 'w-full' : ''}`}
      style={style}
    >
      {loading ? (
        <ActivityIndicator
          size="small"
          color={variant === 'primary' || variant === 'destructive' ? '#fff' : '#6B7280'}
        />
      ) : (
        <View className="flex-row items-center gap-2">
          {icon}
          <Text
            className={`${textVariantClasses[variant]} ${textSizeClasses[size]}`}
            style={textStyle}
          >
            {title}
          </Text>
        </View>
      )}
    </TouchableOpacity>
  );
}
