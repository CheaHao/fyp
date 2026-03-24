import React from 'react';
import { View, type ViewStyle } from 'react-native';

interface DividerProps {
  style?: ViewStyle;
}

export function Divider({ style }: DividerProps) {
  return <View className="h-px bg-gray-200 dark:bg-slate-700 my-3" style={style} />;
}
