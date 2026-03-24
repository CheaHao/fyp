import React from 'react';
import { View, TextInput, TouchableOpacity, type ViewStyle } from 'react-native';
import { Search, X } from 'lucide-react-native';
import { useTheme } from '@/lib/theme';

interface SearchBarProps {
  value: string;
  onChangeText: (text: string) => void;
  placeholder?: string;
  style?: ViewStyle;
  autoFocus?: boolean;
}

export function SearchBar({
  value,
  onChangeText,
  placeholder = 'Search products...',
  style,
  autoFocus,
}: SearchBarProps) {
  const theme = useTheme();

  return (
    <View
      className="flex-row items-center h-11 border border-gray-200 dark:border-slate-700 rounded-lg px-3 gap-2 bg-gray-50 dark:bg-slate-800"
      style={style}
    >
      <Search size={18} color={theme.colors.textTertiary} />
      <TextInput
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={theme.colors.textTertiary}
        autoFocus={autoFocus}
        autoCapitalize="none"
        autoCorrect={false}
        returnKeyType="search"
        className="flex-1 h-full p-0 text-base leading-[22px] text-gray-900 dark:text-gray-50"
      />
      {value.length > 0 && (
        <TouchableOpacity onPress={() => onChangeText('')} hitSlop={8}>
          <X size={18} color={theme.colors.textTertiary} />
        </TouchableOpacity>
      )}
    </View>
  );
}
