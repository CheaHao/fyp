import React from 'react';
import { View, Text } from 'react-native';

interface EmptyStateProps {
  icon?: React.ReactNode;
  title: string;
  description?: string;
  action?: React.ReactNode;
}

export function EmptyState({ icon, title, description, action }: EmptyStateProps) {
  return (
    <View className="flex-1 items-center justify-center p-8">
      {icon && <View className="mb-4">{icon}</View>}
      <Text className="text-lg leading-6 font-semibold text-gray-900 dark:text-gray-50 text-center">
        {title}
      </Text>
      {description && (
        <Text className="text-base leading-[22px] text-gray-500 dark:text-gray-400 text-center mt-2">
          {description}
        </Text>
      )}
      {action && <View className="mt-5">{action}</View>}
    </View>
  );
}
