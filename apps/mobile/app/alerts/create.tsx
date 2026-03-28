import React, { useEffect } from 'react';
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
import { useForm, Controller } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { useTheme, typography, spacing } from '@/lib/theme';
import { useAlertRule, useCreateAlertRule, useUpdateAlertRule } from '@/hooks/use-alerts';
import { useProduct } from '@/hooks/use-products';
import { Button, Input, Card } from '@/components/ui';

const DIRECTIONS = [
  { value: 'below', label: 'Price drops below threshold' },
  { value: 'above', label: 'Price rises above threshold' },
] as const;

const alertSchema = z.object({
  productId: z.string().min(1, 'Product ID is required'),
  direction: z.enum(['above', 'below']),
  targetPrice: z
    .string()
    .min(1, 'Target price is required')
    .refine((v) => !isNaN(parseFloat(v)) && parseFloat(v) > 0, 'Must be a positive number'),
});

type AlertFormValues = z.infer<typeof alertSchema>;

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
  const isEditing = !!editingId;

  const {
    control,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<AlertFormValues>({
    resolver: zodResolver(alertSchema),
    defaultValues: {
      productId: params.productId || '',
      direction: 'below',
      targetPrice: '',
    },
  });

  useEffect(() => {
    if (!existingRule) return;
    reset({
      productId: existingRule.productId,
      direction: existingRule.direction,
      targetPrice: String(existingRule.targetPrice),
    });
  }, [existingRule, reset]);

  const onSubmit = async (values: AlertFormValues) => {
    try {
      if (isEditing && editingId) {
        await updateAlert.mutateAsync({
          id: editingId,
          data: {
            targetPrice: parseFloat(values.targetPrice),
            direction: values.direction,
          },
        });
      } else {
        await createAlert.mutateAsync({
          productId: values.productId.trim(),
          targetPrice: parseFloat(values.targetPrice),
          direction: values.direction,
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
                {product?.name ?? existingRule?.product?.name ?? resolvedProductId}
              </Text>
            </Card>
          ) : (
            <Controller
              control={control}
              name="productId"
              render={({ field: { onChange, onBlur, value } }) => (
                <Input
                  label="Product ID"
                  value={value}
                  onChangeText={onChange}
                  onBlur={onBlur}
                  placeholder="Enter product ID"
                  error={errors.productId?.message}
                />
              )}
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
          <Controller
            control={control}
            name="direction"
            render={({ field: { onChange, value } }) => (
              <>
                {DIRECTIONS.map((dir) => (
                  <TouchableOpacity
                    key={dir.value}
                    onPress={() => onChange(dir.value)}
                    activeOpacity={0.7}
                  >
                    <Card
                      style={
                        [
                          styles.conditionCard,
                          value === dir.value && {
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
                            value === dir.value && {
                              borderColor: theme.colors.primary,
                            },
                          ]}
                        >
                          {value === dir.value && (
                            <View
                              style={[styles.radioInner, { backgroundColor: theme.colors.primary }]}
                            />
                          )}
                        </View>
                        <Text style={[typography.body, { color: theme.colors.text }]}>
                          {dir.label}
                        </Text>
                      </View>
                    </Card>
                  </TouchableOpacity>
                ))}
              </>
            )}
          />

          <Controller
            control={control}
            name="targetPrice"
            render={({ field: { onChange, onBlur, value } }) => (
              <Input
                label="Target Price (RM)"
                value={value}
                onChangeText={onChange}
                onBlur={onBlur}
                keyboardType="decimal-pad"
                placeholder="0.00"
                containerStyle={{ marginTop: spacing.lg }}
                error={errors.targetPrice?.message}
              />
            )}
          />

          <Button
            title={isEditing ? 'Save Changes' : 'Create Alert'}
            onPress={handleSubmit(onSubmit)}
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
