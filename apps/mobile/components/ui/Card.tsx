import React, { type ReactNode } from 'react';
import { View, type StyleProp, type ViewStyle } from 'react-native';

interface CardProps {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
  padded?: boolean;
  elevated?: boolean;
}

export function Card({ children, style, padded = true, elevated = false }: CardProps) {
  return (
    <View
      className={`border border-gray-200 dark:border-slate-700 bg-white dark:bg-slate-950 rounded-xl overflow-hidden ${padded ? 'p-4' : ''} ${elevated ? 'shadow-sm' : ''}`}
      style={style}
    >
      {children}
    </View>
  );
}
