import React, { useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  Alert,
  TextInput as RNTextInput,
} from 'react-native';
import { router } from 'expo-router';
import { useTheme, typography, spacing } from '@/lib/theme';
import { Button, Card } from '@/components/ui';
import { useUpdatePreferences } from '@/hooks/use-preferences';
import { MapPin } from 'lucide-react-native';
import type { DietaryTag } from '@/types';

const DIETARY_OPTIONS: { value: DietaryTag; label: string }[] = [
  { value: 'halal', label: 'Halal' },
  { value: 'no_pork', label: 'No Pork' },
  { value: 'no_beef', label: 'No Beef' },
  { value: 'vegetarian', label: 'Vegetarian' },
  { value: 'pescatarian', label: 'Pescatarian' },
];

const RADIUS_OPTIONS = [5, 10, 20];

export default function OnboardingScreen() {
  const theme = useTheme();
  const updatePreferences = useUpdatePreferences();
  const [selectedDietary, setSelectedDietary] = useState<DietaryTag[]>([]);
  const [selectedRadius, setSelectedRadius] = useState(10);
  const [customRadius, setCustomRadius] = useState('');
  const [locationConsent, setLocationConsent] = useState(false);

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
      router.replace('/(tabs)');
    } catch (err: any) {
      Alert.alert('Error', err.message || 'Failed to save preferences');
    }
  };

  const handleSkip = () => {
    router.replace('/(tabs)');
  };

  return (
    <ScrollView
      style={[styles.flex, { backgroundColor: theme.colors.background }]}
      contentContainerStyle={styles.content}
    >
      <View style={styles.header}>
        <Text style={[typography.h1, { color: theme.colors.primary }]}>Set Your Preferences</Text>
        <Text
          style={[typography.body, { color: theme.colors.textSecondary, marginTop: spacing.sm }]}
        >
          Help us personalise your experience. You can change these anytime.
        </Text>
      </View>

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

      {/* Location Consent */}
      <Text
        style={[
          typography.h3,
          { color: theme.colors.text, marginTop: spacing['2xl'], marginBottom: spacing.sm },
        ]}
      >
        Location Access
      </Text>
      <Text
        style={[
          typography.caption,
          { color: theme.colors.textSecondary, marginBottom: spacing.md },
        ]}
      >
        We use your live location to find nearby stores and provide accurate price comparisons in
        your area.
      </Text>
      <TouchableOpacity onPress={() => setLocationConsent((prev) => !prev)} activeOpacity={0.7}>
        <Card
          style={
            [
              styles.optionCard,
              locationConsent && { borderColor: theme.colors.primary, borderWidth: 2 },
            ] as any
          }
        >
          <View style={styles.checkRow}>
            <View
              style={[
                styles.checkbox,
                { borderColor: theme.colors.border },
                locationConsent && {
                  backgroundColor: theme.colors.primary,
                  borderColor: theme.colors.primary,
                },
              ]}
            >
              {locationConsent && (
                <Text style={{ color: '#fff', fontSize: 12, fontWeight: '700' }}>✓</Text>
              )}
            </View>
            <View style={styles.optionText}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                <MapPin size={14} color={theme.colors.text} />
                <Text style={[typography.bodyMedium, { color: theme.colors.text }]}>
                  I agree to share my location
                </Text>
              </View>
              <Text style={[typography.caption, { color: theme.colors.textSecondary }]}>
                Your location data is only used to show nearby stores and will not be shared with
                third parties.
              </Text>
            </View>
          </View>
        </Card>
      </TouchableOpacity>

      {/* Actions */}
      <Button
        title="Save & Continue"
        onPress={handleSave}
        loading={updatePreferences.isPending}
        disabled={!locationConsent}
        fullWidth
        style={{ marginTop: spacing['3xl'] }}
      />
      <Button
        title="Skip for now"
        variant="ghost"
        onPress={handleSkip}
        fullWidth
        style={{ marginTop: spacing.md }}
      />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: {
    padding: spacing['2xl'],
    paddingBottom: spacing['4xl'],
  },
  header: {
    alignItems: 'center',
    marginBottom: spacing['3xl'],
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
