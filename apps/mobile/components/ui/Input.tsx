import React, { useState } from 'react';
import { View, TextInput, Text, type TextInputProps, type ViewStyle } from 'react-native';

interface InputProps extends Omit<TextInputProps, 'style'> {
  label?: string;
  error?: string;
  containerStyle?: ViewStyle;
}

export function Input({ label, error, containerStyle, ...props }: InputProps) {
  const [focused, setFocused] = useState(false);

  return (
    <View style={containerStyle}>
      {label && (
        <Text className="text-[13px] leading-[18px] font-medium text-gray-500 dark:text-gray-400 mb-1">
          {label}
        </Text>
      )}
      <TextInput
        {...props}
        onFocus={(e) => {
          setFocused(true);
          props.onFocus?.(e);
        }}
        onBlur={(e) => {
          setFocused(false);
          props.onBlur?.(e);
        }}
        placeholderTextColor="#9CA3AF"
        className={`h-12 px-4 text-base leading-[22px] rounded-lg border bg-gray-50 dark:bg-slate-800 text-gray-900 dark:text-gray-50 ${
          error
            ? 'border-red-600 dark:border-red-400'
            : focused
              ? 'border-primary-500 dark:border-primary-400'
              : 'border-gray-200 dark:border-slate-700'
        }`}
      />
      {error && (
        <Text className="text-[13px] leading-[18px] text-red-600 dark:text-red-400 mt-1">
          {error}
        </Text>
      )}
    </View>
  );
}
