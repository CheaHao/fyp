import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  Alert,
  ActivityIndicator,
  TextInput as RNTextInput,
} from 'react-native';
import { Stack, useRouter } from 'expo-router';
import { useTheme, typography, spacing } from '@/lib/theme';
import { Button, Card } from '@/components/ui';
import { usePreferences, useUpdatePreferences } from '@/hooks/use-preferences';
import type { DietaryTag } from '@/types';

const DIETARY_OPTIONS: { value: DietaryTag; label: string; description: string }[] = [
  { value: 'halal', label: 'Halal', description: 'Halal certified products only' },
  { value: 'no_pork', label: 'No Pork', description: 'Exclude pork products' },
  { value: 'no_beef', label: 'No Beef', description: 'Exclude beef products' },
  { value: 'vegetarian', label: 'Vegetarian', description: 'No meat, poultry, or seafood' },
  { value: 'pescatarian', label: 'Pescatarian', description: 'No meat or poultry (fish OK)' },
];

const RADIUS_OPTIONS = [5, 10, 20];

export default function PreferencesScreen() {
  const theme = useTheme();
  const router = useRouter();
  const { data: preferences, isLoading } = usePreferences();
  const updatePreferences = useUpdatePreferences();
  const [selectedDietary, setSelectedDietary] = useState<DietaryTag[]>([]);
  const [selectedRadius, setSelectedRadius] = useState(10);
  const [customRadius, setCustomRadius] = useState('');

  useEffect(() => {
    if (!preferences) return;
    setSelectedDietary((preferences.dietaryPreferences as DietaryTag[]) ?? []);
    const radius = parseFloat(preferences.searchRadiusKm) || 10;
    setSelectedRadius(radius);
    if (!RADIUS_OPTIONS.includes(radius)) {
      setCustomRadius(String(radius));
    }
  }, [preferences]);

  const toggleDietary = (tag: DietaryTag) => {
    setSelectedDietary((prev) =>
      prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag],
    );
  };

  const handleSave = async () => {
    try {
      await updatePreferences.mutateAsync({
        dietaryPreferences: selectedDietary,
        searchRadiusKm: selectedRadius,
      });
      router.back();
    } catch (err: any) {
      Alert.alert('Error', err.message || 'Failed to save preferences');
    }
  };

  if (isLoading) {
    return (
      <>
        <Stack.Screen options={{ title: 'Preferences' }} />
        <View style={[styles.flex, styles.center, { backgroundColor: theme.colors.background }]}>
          <ActivityIndicator size="large" color={theme.colors.primary} />
        </View>
      </>
    );
  }

  return (
    <>
      <Stack.Screen options={{ title: 'Preferences' }} />
      <ScrollView
        style={[styles.flex, { backgroundColor: theme.colors.background }]}
        contentContainerStyle={styles.content}
      >
        {/* Dietary Section */}
        <Text style={[typography.h3, { color: theme.colors.text, marginBottom: spacing.md }]}>
          Dietary Preferences
        </Text>
        {DIETARY_OPTIONS.map((opt) => {
          const selected = selectedDietary.includes(opt.value);
          return (
            <TouchableOpacity
              key={opt.value}
              onPress={() => toggleDietary(opt.value)}
              activeOpacity={0.7}
            >
              <Card
                style={
                  [
                    styles.optionCard,
                    selected && { borderColor: theme.colors.primary, borderWidth: 2 },
                  ] as any
                }
              >
                <View style={styles.checkRow}>
                  <View
                    style={[
                      styles.checkbox,
                      { borderColor: theme.colors.border },
                      selected && {
                        backgroundColor: theme.colors.primary,
                        borderColor: theme.colors.primary,
                      },
                    ]}
                  >
                    {selected && (
                      <Text style={{ color: '#fff', fontSize: 12, fontWeight: '700' }}>✓</Text>
                    )}
                  </View>
                  <View style={styles.optionText}>
                    <Text style={[typography.bodyMedium, { color: theme.colors.text }]}>
                      {opt.label}
                    </Text>
                    <Text style={[typography.caption, { color: theme.colors.textSecondary }]}>
                      {opt.description}
                    </Text>
                  </View>
                </View>
              </Card>
            </TouchableOpacity>
          );
        })}

        {/* Search Radius Section */}
        <Text
          style={[
            typography.h3,
            { color: theme.colors.text, marginTop: spacing['2xl'], marginBottom: spacing.md },
          ]}
        >
          Search Radius
        </Text>
        <Text
          style={[
            typography.caption,
            { color: theme.colors.textSecondary, marginBottom: spacing.md },
          ]}
        >
          How far should we search for stores near you?
        </Text>
        <View style={styles.radiusRow}>
          {RADIUS_OPTIONS.map((km) => {
            const isSelected = selectedRadius === km && !customRadius;
            return (
              <TouchableOpacity
                key={km}
                onPress={() => {
                  setSelectedRadius(km);
                  setCustomRadius('');
                }}
                activeOpacity={0.7}
                style={[
                  styles.radiusChip,
                  { borderColor: theme.colors.border },
                  isSelected && {
                    backgroundColor: theme.colors.primary,
                    borderColor: theme.colors.primary,
                  },
                ]}
              >
                <Text
                  style={[
                    typography.bodyMedium,
                    {
                      color: isSelected ? '#fff' : theme.colors.text,
                      textAlign: 'center',
                    },
                  ]}
                >
                  {km} km
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>
        <View style={styles.customRadiusRow}>
          <Text style={[typography.bodyMedium, { color: theme.colors.text }]}>Custom:</Text>
          <RNTextInput
            value={customRadius}
            onChangeText={(text) => {
              const num = text.replace(/[^0-9]/g, '');
              setCustomRadius(num);
              if (num) setSelectedRadius(parseInt(num, 10));
            }}
            placeholder="e.g. 30"
            keyboardType="number-pad"
            maxLength={4}
            style={[
              styles.customRadiusInput,
              {
                borderColor: customRadius ? theme.colors.primary : theme.colors.border,
                color: theme.colors.text,
                backgroundColor: theme.colors.surface ?? theme.colors.background,
              },
            ]}
            placeholderTextColor={theme.colors.textSecondary}
          />
          <Text style={[typography.bodyMedium, { color: theme.colors.textSecondary }]}>km</Text>
        </View>

        <Button
          title="Save Changes"
          onPress={handleSave}
          loading={updatePreferences.isPending}
          fullWidth
          style={{ marginTop: spacing['3xl'] }}
        />
      </ScrollView>
    </>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  center: { alignItems: 'center', justifyContent: 'center' },
  content: {
    padding: spacing['2xl'],
    paddingBottom: spacing['4xl'],
  },
  optionCard: {
    padding: spacing.md,
    marginBottom: spacing.sm,
  },
  checkRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  checkbox: {
    width: 22,
    height: 22,
    borderRadius: 4,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  optionText: {
    flex: 1,
    gap: 2,
  },
  radiusRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  radiusChip: {
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    borderRadius: 20,
    borderWidth: 1,
  },
  customRadiusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginTop: spacing.md,
  },
  customRadiusInput: {
    width: 80,
    height: 40,
    borderRadius: 10,
    borderWidth: 1,
    fontSize: 16,
    textAlign: 'center',
    paddingHorizontal: spacing.sm,
  },
});
