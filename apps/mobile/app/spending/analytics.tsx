import React from 'react';
import { Stack } from 'expo-router';
import AnalyticsContent from '@/components/spending/analytics-screen';

export default function SpendingAnalyticsRoute() {
  return (
    <>
      <Stack.Screen options={{ title: 'Spending Analytics' }} />
      <AnalyticsContent />
    </>
  );
}
