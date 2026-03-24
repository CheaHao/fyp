import React from 'react';
import { View, Text } from 'react-native';

type BadgeVariant = 'default' | 'success' | 'warning' | 'destructive' | 'primary';

interface BadgeProps {
  label: string;
  variant?: BadgeVariant;
}

const bgClasses: Record<BadgeVariant, string> = {
  default: 'bg-gray-50 dark:bg-slate-800',
  success: 'bg-emerald-500/20',
  warning: 'bg-amber-500/20',
  destructive: 'bg-red-600/20',
  primary: 'bg-primary-500/20 dark:bg-primary-400/20',
};

const fgClasses: Record<BadgeVariant, string> = {
  default: 'text-gray-500 dark:text-gray-400',
  success: 'text-emerald-500 dark:text-emerald-300',
  warning: 'text-amber-500 dark:text-amber-300',
  destructive: 'text-red-600 dark:text-red-400',
  primary: 'text-primary-500 dark:text-primary-400',
};

export function Badge({ label, variant = 'default' }: BadgeProps) {
  return (
    <View className={`px-2 py-0.5 rounded-full self-start ${bgClasses[variant]}`}>
      <Text className={`text-[11px] leading-[14px] ${fgClasses[variant]}`}>{label}</Text>
    </View>
  );
}
