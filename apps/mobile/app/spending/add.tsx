import React from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  Alert,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { useRouter, Stack } from 'expo-router';
import { useForm, Controller, useFieldArray } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { useTheme, typography, spacing } from '@/lib/theme';
import { useCreateSpending } from '@/hooks/use-spending';
import { Button, Input, Card } from '@/components/ui';
import type { CreateSpendingInput } from '@/types';

const itemSchema = z.object({
  productId: z.string().min(1, 'Product ID is required'),
  quantity: z
    .string()
    .min(1, 'Required')
    .refine((v) => !isNaN(parseInt(v, 10)) && parseInt(v, 10) > 0, 'Must be a positive number'),
  unitPrice: z
    .string()
    .min(1, 'Required')
    .refine((v) => !isNaN(parseFloat(v)) && parseFloat(v) > 0, 'Must be a positive number'),
});

const spendingSchema = z.object({
  storeId: z.string().optional(),
  date: z
    .string()
    .min(1, 'Date is required')
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'Must be YYYY-MM-DD format'),
  items: z.array(itemSchema).min(1, 'Add at least one item'),
});

type SpendingFormValues = z.infer<typeof spendingSchema>;

export default function AddSpendingScreen() {
  const theme = useTheme();
  const router = useRouter();
  const createSpending = useCreateSpending();

  const {
    control,
    handleSubmit,
    watch,
    formState: { errors },
  } = useForm<SpendingFormValues>({
    resolver: zodResolver(spendingSchema),
    defaultValues: {
      storeId: '',
      date: new Date().toISOString().slice(0, 10),
      items: [{ productId: '', quantity: '1', unitPrice: '' }],
    },
  });

  const { fields, append, remove } = useFieldArray({ control, name: 'items' });

  const watchItems = watch('items');
  const total = watchItems.reduce((sum, it) => {
    const p = parseFloat(it.unitPrice) || 0;
    const q = parseInt(it.quantity, 10) || 1;
    return sum + p * q;
  }, 0);

  const onSubmit = async (values: SpendingFormValues) => {
    const payload: CreateSpendingInput = {
      storeId: values.storeId?.trim() || undefined,
      occurredAt: values.date,
      totalAmount: total,
      source: 'manual',
      items: values.items.map((it) => ({
        productId: it.productId.trim(),
        quantity: parseInt(it.quantity, 10) || 1,
        unitPrice: parseFloat(it.unitPrice),
        lineTotal: (parseInt(it.quantity, 10) || 1) * parseFloat(it.unitPrice),
      })),
    };

    try {
      await createSpending.mutateAsync(payload);
      router.back();
    } catch (err: any) {
      Alert.alert('Error', err.message || 'Failed to save');
    }
  };

  return (
    <>
      <Stack.Screen options={{ title: 'Add Spending' }} />
      <KeyboardAvoidingView
        style={[styles.flex, { backgroundColor: theme.colors.background }]}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <Controller
            control={control}
            name="storeId"
            render={({ field: { onChange, onBlur, value } }) => (
              <Input
                label="Store ID (optional)"
                value={value}
                onChangeText={onChange}
                onBlur={onBlur}
                placeholder="e.g. store_abc123"
              />
            )}
          />
          <Controller
            control={control}
            name="date"
            render={({ field: { onChange, onBlur, value } }) => (
              <Input
                label="Date (YYYY-MM-DD)"
                value={value}
                onChangeText={onChange}
                onBlur={onBlur}
                placeholder="2024-01-15"
                containerStyle={{ marginTop: spacing.lg }}
                error={errors.date?.message}
              />
            )}
          />

          <Text
            style={[
              typography.h3,
              { color: theme.colors.text, marginTop: spacing['2xl'], marginBottom: spacing.md },
            ]}
          >
            Items
          </Text>
          {errors.items?.root && (
            <Text style={[typography.caption, { color: theme.colors.destructive }]}>
              {errors.items.root.message}
            </Text>
          )}

          {fields.map((field, idx) => (
            <Card key={field.id} style={styles.itemCard}>
              <Controller
                control={control}
                name={`items.${idx}.productId`}
                render={({ field: { onChange, onBlur, value } }) => (
                  <Input
                    label="Product ID"
                    value={value}
                    onChangeText={onChange}
                    onBlur={onBlur}
                    placeholder="Product ID"
                    error={errors.items?.[idx]?.productId?.message}
                  />
                )}
              />
              <View style={styles.itemRow}>
                <Controller
                  control={control}
                  name={`items.${idx}.quantity`}
                  render={({ field: { onChange, onBlur, value } }) => (
                    <Input
                      label="Qty"
                      value={value}
                      onChangeText={onChange}
                      onBlur={onBlur}
                      keyboardType="numeric"
                      containerStyle={{ flex: 1 }}
                      error={errors.items?.[idx]?.quantity?.message}
                    />
                  )}
                />
                <Controller
                  control={control}
                  name={`items.${idx}.unitPrice`}
                  render={({ field: { onChange, onBlur, value } }) => (
                    <Input
                      label="Unit Price (RM)"
                      value={value}
                      onChangeText={onChange}
                      onBlur={onBlur}
                      keyboardType="decimal-pad"
                      placeholder="0.00"
                      containerStyle={{ flex: 2 }}
                      error={errors.items?.[idx]?.unitPrice?.message}
                    />
                  )}
                />
              </View>
              {fields.length > 1 && (
                <Button
                  title="Remove"
                  variant="ghost"
                  size="sm"
                  onPress={() => remove(idx)}
                  textStyle={{ color: theme.colors.destructive }}
                />
              )}
            </Card>
          ))}

          <Button
            title="+ Add Item"
            variant="outline"
            onPress={() => append({ productId: '', quantity: '1', unitPrice: '' })}
            fullWidth
          />

          <View style={styles.totalRow}>
            <Text style={[typography.h3, { color: theme.colors.text }]}>Total</Text>
            <Text style={[typography.h2, { color: theme.colors.primary }]}>
              RM {total.toFixed(2)}
            </Text>
          </View>

          <Button
            title="Save Spending"
            onPress={handleSubmit(onSubmit)}
            loading={createSpending.isPending}
            fullWidth
            style={{ marginTop: spacing.lg }}
          />
        </ScrollView>
      </KeyboardAvoidingView>
    </>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: {
    padding: spacing['2xl'],
    gap: spacing.md,
    paddingBottom: spacing['4xl'],
  },
  itemCard: {
    padding: spacing.md,
    marginBottom: spacing.sm,
    gap: spacing.sm,
  },
  itemRow: {
    flexDirection: 'row',
    gap: spacing.md,
  },
  totalRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: spacing.xl,
    paddingTop: spacing.lg,
    borderTopWidth: 1,
  },
});
