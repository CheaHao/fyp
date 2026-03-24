import React, { useState } from 'react';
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
import { useTheme, typography, spacing } from '@/lib/theme';
import { useCreateSpending } from '@/hooks/use-spending';
import { Button, Input, Card } from '@/components/ui';
import type { CreateSpendingInput } from '@/types';

export default function AddSpendingScreen() {
  const theme = useTheme();
  const router = useRouter();
  const createSpending = useCreateSpending();

  const [storeId, setStoreId] = useState('');
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [items, setItems] = useState([{ productId: '', quantity: '1', unitPrice: '' }]);

  const addItem = () => setItems([...items, { productId: '', quantity: '1', unitPrice: '' }]);

  const updateItem = (idx: number, field: string, value: string) => {
    const updated = [...items];
    updated[idx] = { ...updated[idx], [field]: value };
    setItems(updated);
  };

  const removeItem = (idx: number) => {
    if (items.length === 1) return;
    setItems(items.filter((_, i) => i !== idx));
  };

  const total = items.reduce((sum, it) => {
    const p = parseFloat(it.unitPrice) || 0;
    const q = parseInt(it.quantity, 10) || 1;
    return sum + p * q;
  }, 0);

  const handleSubmit = async () => {
    const validItems = items.filter((it) => it.productId.trim() && parseFloat(it.unitPrice) > 0);
    if (validItems.length === 0) {
      Alert.alert('Error', 'Add at least one item with a product ID and price');
      return;
    }

    const payload: CreateSpendingInput = {
      storeId: storeId.trim() || undefined,
      occurredAt: date,
      totalAmount: total,
      source: 'manual',
      items: validItems.map((it) => ({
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
          <Input
            label="Store ID (optional)"
            value={storeId}
            onChangeText={setStoreId}
            placeholder="e.g. store_abc123"
          />
          <Input
            label="Date (YYYY-MM-DD)"
            value={date}
            onChangeText={setDate}
            placeholder="2024-01-15"
            containerStyle={{ marginTop: spacing.lg }}
          />

          <Text
            style={[
              typography.h3,
              { color: theme.colors.text, marginTop: spacing['2xl'], marginBottom: spacing.md },
            ]}
          >
            Items
          </Text>

          {items.map((item, idx) => (
            <Card key={idx} style={styles.itemCard}>
              <Input
                label="Product ID"
                value={item.productId}
                onChangeText={(v) => updateItem(idx, 'productId', v)}
                placeholder="Product ID"
              />
              <View style={styles.itemRow}>
                <Input
                  label="Qty"
                  value={item.quantity}
                  onChangeText={(v) => updateItem(idx, 'quantity', v)}
                  keyboardType="numeric"
                  containerStyle={{ flex: 1 }}
                />
                <Input
                  label="Unit Price (RM)"
                  value={item.unitPrice}
                  onChangeText={(v) => updateItem(idx, 'unitPrice', v)}
                  keyboardType="decimal-pad"
                  placeholder="0.00"
                  containerStyle={{ flex: 2 }}
                />
              </View>
              {items.length > 1 && (
                <Button
                  title="Remove"
                  variant="ghost"
                  size="sm"
                  onPress={() => removeItem(idx)}
                  textStyle={{ color: theme.colors.destructive }}
                />
              )}
            </Card>
          ))}

          <Button title="+ Add Item" variant="outline" onPress={addItem} fullWidth />

          <View style={styles.totalRow}>
            <Text style={[typography.h3, { color: theme.colors.text }]}>Total</Text>
            <Text style={[typography.h2, { color: theme.colors.primary }]}>
              RM {total.toFixed(2)}
            </Text>
          </View>

          <Button
            title="Save Spending"
            onPress={handleSubmit}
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
