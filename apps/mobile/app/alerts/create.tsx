import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  Alert,
  TouchableOpacity,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
} from 'react-native';
import { useLocalSearchParams, useRouter, Stack } from 'expo-router';
import { useTheme, typography, spacing } from '@/lib/theme';
import { useAlertRule, useCreateAlertRule, useUpdateAlertRule } from '@/hooks/use-alerts';
import { useProduct } from '@/hooks/use-products';
import { Button, Input, Card } from '@/components/ui';

const DIRECTIONS = [
  { value: 'below', label: 'Price drops below threshold' },
  { value: 'above', label: 'Price rises above threshold' },
] as const;

export default function CreateAlertScreen() {
  const theme = useTheme();
  const router = useRouter();
  const params = useLocalSearchParams<{ id?: string; productId?: string }>();
  const editingId = params.id;
  const createAlert = useCreateAlertRule();
  const updateAlert = useUpdateAlertRule();
  const { data: existingRule, isLoading: existingRuleLoading } = useAlertRule(editingId ?? '');
  const resolvedProductId = existingRule?.productId ?? params.productId ?? '';
  const { data: product } = useProduct(resolvedProductId);

  const [productId, setProductId] = useState(params.productId || '');
  const [direction, setDirection] = useState<'above' | 'below'>('below');
  const [targetPrice, setTargetPrice] = useState('');
  const isEditing = !!editingId;

  useEffect(() => {
    if (!existingRule) return;
    setProductId(existingRule.productId);
    setDirection(existingRule.direction);
    setTargetPrice(String(existingRule.targetPrice));
  }, [existingRule]);

  const handleSubmit = async () => {
    if (!productId.trim()) {
      Alert.alert('Error', 'Product ID is required');
      return;
    }
    if (!targetPrice) {
      Alert.alert('Error', 'Enter a target price');
      return;
    }

    try {
      if (isEditing && editingId) {
        await updateAlert.mutateAsync({
          id: editingId,
          data: {
            targetPrice: parseFloat(targetPrice),
            direction,
          },
        });
      } else {
        await createAlert.mutateAsync({
          productId: productId.trim(),
          targetPrice: parseFloat(targetPrice),
          direction,
        });
      }
      router.back();
    } catch (err: any) {
      Alert.alert('Error', err.message || `Failed to ${isEditing ? 'update' : 'create'} alert`);
    }
  };

  if (isEditing && existingRuleLoading && !existingRule) {
    return (
      <View style={[styles.flex, styles.center, { backgroundColor: theme.colors.background }]}>
        <ActivityIndicator size="large" color={theme.colors.primary} />
      </View>
    );
  }

  return (
    <>
      <Stack.Screen options={{ title: isEditing ? 'Edit Price Alert' : 'Create Price Alert' }} />
      <KeyboardAvoidingView
        style={[styles.flex, { backgroundColor: theme.colors.background }]}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          {resolvedProductId ? (
            <Card style={styles.productCard}>
              <Text style={[typography.captionMedium, { color: theme.colors.textSecondary }]}>
                Product
              </Text>
              <Text style={[typography.bodyMedium, { color: theme.colors.text }]}>
                {product?.name ?? existingRule?.product?.name ?? productId}
              </Text>
            </Card>
          ) : (
            <Input
              label="Product ID"
              value={productId}
              onChangeText={setProductId}
              placeholder="Enter product ID"
            />
          )}

          <Text
            style={[
              typography.bodyMedium,
              { color: theme.colors.text, marginTop: spacing.xl, marginBottom: spacing.sm },
            ]}
          >
            Alert Direction
          </Text>
          {DIRECTIONS.map((dir) => (
            <TouchableOpacity
              key={dir.value}
              onPress={() => setDirection(dir.value)}
              activeOpacity={0.7}
            >
              <Card
                style={
                  [
                    styles.conditionCard,
                    direction === dir.value && {
                      borderColor: theme.colors.primary,
                      borderWidth: 2,
                    },
                  ] as any
                }
              >
                <View style={styles.radioRow}>
                  <View
                    style={[
                      styles.radio,
                      { borderColor: theme.colors.border },
                      direction === dir.value && {
                        borderColor: theme.colors.primary,
                      },
                    ]}
                  >
                    {direction === dir.value && (
                      <View
                        style={[styles.radioInner, { backgroundColor: theme.colors.primary }]}
                      />
                    )}
                  </View>
                  <Text style={[typography.body, { color: theme.colors.text }]}>{dir.label}</Text>
                </View>
              </Card>
            </TouchableOpacity>
          ))}

          <Input
            label="Target Price (RM)"
            value={targetPrice}
            onChangeText={setTargetPrice}
            keyboardType="decimal-pad"
            placeholder="0.00"
            containerStyle={{ marginTop: spacing.lg }}
          />

          <Button
            title={isEditing ? 'Save Changes' : 'Create Alert'}
            onPress={handleSubmit}
            loading={createAlert.isPending || updateAlert.isPending}
            fullWidth
            style={{ marginTop: spacing['2xl'] }}
          />
        </ScrollView>
      </KeyboardAvoidingView>
    </>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  center: { alignItems: 'center', justifyContent: 'center' },
  content: {
    padding: spacing['2xl'],
    gap: spacing.sm,
  },
  productCard: {
    padding: spacing.md,
    gap: spacing.xs,
  },
  conditionCard: {
    padding: spacing.md,
  },
  radioRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  radio: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioInner: {
    width: 12,
    height: 12,
    borderRadius: 6,
  },
});
