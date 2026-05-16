import React, { useCallback, useEffect, useRef, useState } from 'react';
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
import MapView, {
  Marker,
  type MapPressEvent,
  type MarkerDragStartEndEvent,
} from 'react-native-maps';
import * as Location from 'expo-location';
import { Crosshair, MapPin } from 'lucide-react-native';
import { useTheme, typography, spacing } from '@/lib/theme';
import { Button, Card } from '@/components/ui';
import { usePreferences, useUpdatePreferences } from '@/hooks/use-preferences';
import {
  fetchAutocomplete,
  fetchPlaceDetails,
  isGooglePlacesEnabled,
  lastReverseGeocodeError,
  reverseGeocode,
  type PlaceSuggestion,
} from '@/lib/google-places';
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

  const [address, setAddress] = useState('');
  const [pinPosition, setPinPosition] = useState<{ lat: number; lng: number } | null>(null);
  const [geoLocating, setGeoLocating] = useState(false);
  const [geoError, setGeoError] = useState('');
  const [suggestions, setSuggestions] = useState<PlaceSuggestion[]>([]);
  const [suggestionsOpen, setSuggestionsOpen] = useState(false);
  const suppressNextAutocompleteRef = useRef(false);
  const addressHydratedRef = useRef(false);
  const mapRef = useRef<MapView | null>(null);

  useEffect(() => {
    if (!preferences) return;
    setSelectedDietary((preferences.dietaryPreferences as DietaryTag[]) ?? []);
    const radius = parseFloat(preferences.searchRadiusKm) || 10;
    setSelectedRadius(radius);
    if (!RADIUS_OPTIONS.includes(radius)) {
      setCustomRadius(String(radius));
    }
    if (!addressHydratedRef.current) {
      addressHydratedRef.current = true;
      suppressNextAutocompleteRef.current = true;
      setAddress(preferences.address ?? '');
      if (preferences.lat != null && preferences.lng != null) {
        setPinPosition({ lat: preferences.lat, lng: preferences.lng });
      }
    }
  }, [preferences]);

  useEffect(() => {
    if (!isGooglePlacesEnabled()) return;
    if (suppressNextAutocompleteRef.current) {
      suppressNextAutocompleteRef.current = false;
      return;
    }
    if (address.trim().length < 2) {
      setSuggestions([]);
      setSuggestionsOpen(false);
      return;
    }

    const timer = setTimeout(async () => {
      try {
        const results = await fetchAutocomplete(address);
        setSuggestions(results);
        setSuggestionsOpen(results.length > 0);
      } catch {
        // ignore
      }
    }, 250);

    return () => clearTimeout(timer);
  }, [address]);

  const recenterMap = useCallback((lat: number, lng: number) => {
    mapRef.current?.animateToRegion(
      { latitude: lat, longitude: lng, latitudeDelta: 0.01, longitudeDelta: 0.01 },
      400,
    );
  }, []);

  const detectCurrentLocation = async () => {
    setGeoError('');
    setGeoLocating(true);
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        setGeoError('Location permission denied');
        return;
      }
      const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
      const lat = pos.coords.latitude;
      const lng = pos.coords.longitude;
      setPinPosition({ lat, lng });
      recenterMap(lat, lng);
      const formatted = await reverseGeocode(lat, lng);
      if (formatted) {
        suppressNextAutocompleteRef.current = true;
        setAddress(formatted);
        setSuggestionsOpen(false);
      } else {
        setGeoError(`Address lookup failed: ${lastReverseGeocodeError ?? 'unknown'}`);
      }
    } catch (err: any) {
      setGeoError(err?.message ?? 'Failed to get current location');
    } finally {
      setGeoLocating(false);
    }
  };

  const handlePinChange = async (lat: number, lng: number) => {
    setPinPosition({ lat, lng });
    const formatted = await reverseGeocode(lat, lng);
    if (formatted) {
      suppressNextAutocompleteRef.current = true;
      setAddress(formatted);
      setSuggestionsOpen(false);
    }
  };

  const handleSuggestionSelect = async (suggestion: PlaceSuggestion) => {
    suppressNextAutocompleteRef.current = true;
    const composed = suggestion.secondaryText
      ? `${suggestion.mainText}, ${suggestion.secondaryText}`
      : suggestion.mainText;
    setAddress(composed);
    setSuggestionsOpen(false);
    setSuggestions([]);
    const place = await fetchPlaceDetails(suggestion.placeId);
    if (place) {
      setPinPosition({ lat: place.lat, lng: place.lng });
      recenterMap(place.lat, place.lng);
      if (place.formattedAddress) setAddress(place.formattedAddress);
    }
  };

  const clearAddress = () => {
    suppressNextAutocompleteRef.current = true;
    setAddress('');
    setPinPosition(null);
    setSuggestions([]);
    setSuggestionsOpen(false);
    setGeoError('');
  };

  const toggleDietary = (tag: DietaryTag) => {
    setSelectedDietary((prev) =>
      prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag],
    );
  };

  const handleSave = async () => {
    try {
      const trimmedAddress = address.trim();
      await updatePreferences.mutateAsync({
        dietaryPreferences: selectedDietary,
        searchRadiusKm: selectedRadius,
        address: trimmedAddress.length > 0 ? trimmedAddress : null,
        lat: pinPosition ? pinPosition.lat : null,
        lng: pinPosition ? pinPosition.lng : null,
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

        {/* Address Section */}
        <Text
          style={[
            typography.h3,
            { color: theme.colors.text, marginTop: spacing['2xl'], marginBottom: spacing.sm },
          ]}
        >
          Address
        </Text>
        <Text
          style={[
            typography.caption,
            { color: theme.colors.textSecondary, marginBottom: spacing.md },
          ]}
        >
          Set your home address so we can show nearby stores and accurate price comparisons in your
          area.
        </Text>

        <View style={{ position: 'relative', zIndex: 10 }}>
          <RNTextInput
            value={address}
            onChangeText={setAddress}
            onFocus={() => {
              if (suggestions.length > 0) setSuggestionsOpen(true);
            }}
            placeholder="Street, neighbourhood, city"
            placeholderTextColor={theme.colors.textSecondary}
            style={{
              borderWidth: 1,
              borderColor: theme.colors.border,
              borderRadius: 8,
              paddingHorizontal: spacing.md,
              paddingVertical: spacing.sm,
              color: theme.colors.text,
              backgroundColor: theme.colors.surface ?? theme.colors.background,
            }}
          />
          {suggestionsOpen && suggestions.length > 0 && (
            <View
              style={{
                position: 'absolute',
                top: 48,
                left: 0,
                right: 0,
                backgroundColor: '#fff',
                borderWidth: 1,
                borderColor: theme.colors.border,
                borderRadius: 8,
                zIndex: 20,
                elevation: 4,
                shadowColor: '#000',
                shadowOpacity: 0.1,
                shadowRadius: 8,
                shadowOffset: { width: 0, height: 2 },
              }}
            >
              {suggestions.map((s) => (
                <TouchableOpacity
                  key={s.placeId}
                  onPress={() => handleSuggestionSelect(s)}
                  activeOpacity={0.7}
                  style={{
                    flexDirection: 'row',
                    alignItems: 'flex-start',
                    paddingHorizontal: spacing.md,
                    paddingVertical: spacing.sm,
                    gap: spacing.sm,
                    borderBottomWidth: 1,
                    borderBottomColor: theme.colors.border,
                  }}
                >
                  <MapPin size={16} color="#64748b" />
                  <View style={{ flex: 1 }}>
                    <Text
                      style={[typography.bodyMedium, { color: '#0f172a' }]}
                      numberOfLines={1}
                    >
                      {s.mainText}
                    </Text>
                    {s.secondaryText ? (
                      <Text
                        style={[typography.caption, { color: '#64748b' }]}
                        numberOfLines={1}
                      >
                        {s.secondaryText}
                      </Text>
                    ) : null}
                  </View>
                </TouchableOpacity>
              ))}
            </View>
          )}
        </View>

        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            marginTop: spacing.sm,
            gap: spacing.sm,
          }}
        >
          <Text style={[typography.caption, { color: theme.colors.textSecondary, flex: 1 }]}>
            Tap on the map to drop a pin, or drag the pin to adjust.
          </Text>
          <View style={{ flexDirection: 'row', gap: spacing.xs }}>
            {(address.length > 0 || pinPosition) && (
              <TouchableOpacity
                onPress={clearAddress}
                style={{
                  paddingHorizontal: spacing.sm,
                  paddingVertical: spacing.xs,
                  borderRadius: 6,
                  borderWidth: 1,
                  borderColor: theme.colors.border,
                }}
              >
                <Text style={[typography.caption, { color: theme.colors.text }]}>Clear</Text>
              </TouchableOpacity>
            )}
            <TouchableOpacity
              onPress={detectCurrentLocation}
              disabled={geoLocating}
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                gap: 4,
                paddingHorizontal: spacing.sm,
                paddingVertical: spacing.xs,
                borderRadius: 6,
                borderWidth: 1,
                borderColor: theme.colors.border,
                opacity: geoLocating ? 0.5 : 1,
              }}
            >
              <Crosshair size={14} color={theme.colors.text} />
              <Text style={[typography.caption, { color: theme.colors.text }]}>
                {geoLocating ? 'Locating...' : 'Use current location'}
              </Text>
            </TouchableOpacity>
          </View>
        </View>

        <View
          style={{
            height: 220,
            marginTop: spacing.sm,
            borderRadius: 8,
            overflow: 'hidden',
            borderWidth: 1,
            borderColor: theme.colors.border,
          }}
        >
          <MapView
            ref={mapRef}
            style={{ flex: 1 }}
            initialRegion={{
              latitude: pinPosition?.lat ?? 3.139,
              longitude: pinPosition?.lng ?? 101.6869,
              latitudeDelta: pinPosition ? 0.01 : 0.5,
              longitudeDelta: pinPosition ? 0.01 : 0.5,
            }}
            onPress={(event: MapPressEvent) => {
              const { latitude, longitude } = event.nativeEvent.coordinate;
              handlePinChange(latitude, longitude);
            }}
          >
            {pinPosition ? (
              <Marker
                draggable
                coordinate={{ latitude: pinPosition.lat, longitude: pinPosition.lng }}
                onDragEnd={(event: MarkerDragStartEndEvent) => {
                  const { latitude, longitude } = event.nativeEvent.coordinate;
                  handlePinChange(latitude, longitude);
                }}
              />
            ) : null}
          </MapView>
        </View>

        {pinPosition ? (
          <Text
            style={[
              typography.caption,
              { color: theme.colors.textSecondary, marginTop: spacing.xs },
            ]}
          >
            Pin: {pinPosition.lat.toFixed(5)}, {pinPosition.lng.toFixed(5)}
          </Text>
        ) : null}
        {geoError ? (
          <Text
            style={[
              typography.caption,
              { color: theme.colors.destructive, marginTop: spacing.xs },
            ]}
          >
            {geoError}
          </Text>
        ) : null}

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
