import React, { useState, useRef, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Alert,
  TextInput as RNTextInput,
  TouchableOpacity,
} from 'react-native';
import { Link } from 'expo-router';
import { useForm, Controller } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import MapView, { Marker, type MapPressEvent, type MarkerDragEvent } from 'react-native-maps';
import * as Location from 'expo-location';
import { useAuth } from '@/contexts/auth-context';
import { EMAIL_VERIFICATION_ENABLED } from '@/lib/constants';
import { useTheme, typography, spacing, colors } from '@/lib/theme';
import { Button, Input, Card } from '@/components/ui';
import { apiClient, ApiError } from '@/lib/api-client';
import { useUpdatePreferences } from '@/hooks/use-preferences';
import {
  fetchAutocomplete,
  fetchPlaceDetails,
  isGooglePlacesEnabled,
  lastReverseGeocodeError,
  reverseGeocode,
  type PlaceSuggestion,
} from '@/lib/google-places';
import { Crosshair, MapPin } from 'lucide-react-native';
import type { DietaryTag } from '@/types';

// ─── Step 1: Email & Password ───────────────────────────────────────────────
const credentialsSchema = z
  .object({
    email: z.string().min(1, 'Email is required').email('Please enter a valid email'),
    password: z
      .string()
      .min(8, 'Password must be at least 8 characters')
      .regex(
        /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/,
        'Must contain a lowercase letter, an uppercase letter and a number',
      ),
    confirmPassword: z.string().min(1, 'Please confirm your password'),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword'],
  });

type CredentialsFormValues = z.infer<typeof credentialsSchema>;

// ─── Dietary + Radius options ───────────────────────────────────────────────
const DIETARY_OPTIONS: { value: DietaryTag; label: string }[] = [
  { value: 'halal', label: 'Halal' },
  { value: 'no_pork', label: 'No Pork' },
  { value: 'no_beef', label: 'No Beef' },
  { value: 'vegetarian', label: 'Vegetarian' },
  { value: 'pescatarian', label: 'Pescatarian' },
];

const RADIUS_OPTIONS = [5, 10, 20];

export default function RegisterScreen() {
  const theme = useTheme();
  const { register: registerUser } = useAuth();
  const updatePreferences = useUpdatePreferences();

  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [loading, setLoading] = useState(false);
  const [serverError, setServerError] = useState('');

  // Credentials from step 1
  const [credentials, setCredentials] = useState({ email: '', password: '' });

  // Verification code (step 2)
  const [codeDigits, setCodeDigits] = useState(['', '', '', '', '', '']);
  const codeInputRefs = useRef<(RNTextInput | null)[]>([]);

  // Preferences (step 3)
  const [selectedDietary, setSelectedDietary] = useState<DietaryTag[]>([]);
  const [selectedRadius, setSelectedRadius] = useState(10);
  const [customRadius, setCustomRadius] = useState('');
  const [locationConsent, setLocationConsent] = useState(false);

  // Address + map state
  const [address, setAddress] = useState('');
  const [pinPosition, setPinPosition] = useState<{ lat: number; lng: number } | null>(null);
  const [geoLocating, setGeoLocating] = useState(false);
  const [geoError, setGeoError] = useState('');
  const [suggestions, setSuggestions] = useState<PlaceSuggestion[]>([]);
  const [suggestionsOpen, setSuggestionsOpen] = useState(false);
  const suppressNextAutocompleteRef = useRef(false);
  const mapRef = useRef<MapView | null>(null);

  // Resend cooldown
  const [resendCooldown, setResendCooldown] = useState(0);

  useEffect(() => {
    if (resendCooldown <= 0) return;
    const timer = setInterval(() => {
      setResendCooldown((prev) => prev - 1);
    }, 1000);
    return () => clearInterval(timer);
  }, [resendCooldown]);

  // Debounced address autocomplete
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

  const {
    control,
    handleSubmit,
    formState: { errors },
  } = useForm<CredentialsFormValues>({
    resolver: zodResolver(credentialsSchema),
    defaultValues: { email: '', password: '', confirmPassword: '' },
  });

  // ─── Step 1 → send verification code ─────────────────────────────────────
  const onCredentialsSubmit = async (values: CredentialsFormValues) => {
    setServerError('');
    setLoading(true);
    try {
      const trimmedEmail = values.email.trim();
      setCredentials({ email: trimmedEmail, password: values.password });

      if (!EMAIL_VERIFICATION_ENABLED) {
        // Frontend bypass enabled — skip verification step and proceed to preferences
        setStep(3);
        return;
      }

      await apiClient.post('/auth/send-verification-code', { email: trimmedEmail });
      setResendCooldown(30);
      setStep(2);
    } catch (err: any) {
      // If backend reports verification disabled, continue to preferences.
      if (err instanceof ApiError && /verification is currently disabled/i.test(err.message)) {
        setStep(3);
        return;
      }
      if (err instanceof ApiError) {
        setServerError(err.message);
      } else {
        setServerError('Network error — please check your connection');
      }
    } finally {
      setLoading(false);
    }
  };

  // ─── Step 2 → verify code ────────────────────────────────────────────────
  const handleCodeChange = (text: string, index: number) => {
    const newDigits = [...codeDigits];
    // Handle paste of full code
    if (text.length > 1) {
      const digits = text.replace(/\D/g, '').slice(0, 6).split('');
      digits.forEach((d, i) => {
        if (i < 6) newDigits[i] = d;
      });
      setCodeDigits(newDigits);
      const nextIdx = Math.min(digits.length, 5);
      codeInputRefs.current[nextIdx]?.focus();
      return;
    }
    newDigits[index] = text.replace(/\D/g, '');
    setCodeDigits(newDigits);
    if (text && index < 5) {
      codeInputRefs.current[index + 1]?.focus();
    }
  };

  const handleCodeKeyPress = (key: string, index: number) => {
    if (key === 'Backspace' && !codeDigits[index] && index > 0) {
      codeInputRefs.current[index - 1]?.focus();
    }
  };

  const onVerifyCode = async () => {
    setServerError('');
    const code = codeDigits.join('');
    if (code.length !== 6) {
      setServerError('Please enter the full 6-digit code');
      return;
    }
    setLoading(true);
    try {
      await apiClient.post('/auth/verify-code', {
        email: credentials.email,
        code,
      });
      setStep(3);
    } catch (err: any) {
      if (err instanceof ApiError) {
        setServerError(err.message);
      } else {
        setServerError('Failed to verify code');
      }
    } finally {
      setLoading(false);
    }
  };

  const resendCode = async () => {
    setServerError('');
    setLoading(true);
    try {
      await apiClient.post('/auth/send-verification-code', { email: credentials.email });
      setResendCooldown(30);
      Alert.alert('Code Sent', 'A new verification code has been sent to your email.');
    } catch (err: any) {
      if (err instanceof ApiError) {
        setServerError(err.message);
      } else {
        setServerError('Failed to resend code');
      }
    } finally {
      setLoading(false);
    }
  };

  // ─── Step 3 → save preferences & create account ──────────────────────────
  const toggleDietary = (tag: DietaryTag) => {
    setSelectedDietary((prev) =>
      prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag],
    );
  };

  const onCreateAccount = async () => {
    setServerError('');
    setLoading(true);
    try {
      const code = codeDigits.join('');
      await registerUser(credentials.email, credentials.password, code);
      // Save preferences after account creation
      const trimmedAddress = address.trim();
      await updatePreferences.mutateAsync({
        dietaryPreferences: selectedDietary,
        searchRadiusKm: selectedRadius,
        address: trimmedAddress.length > 0 ? trimmedAddress : null,
        lat: pinPosition ? pinPosition.lat : null,
        lng: pinPosition ? pinPosition.lng : null,
      });
    } catch (err: any) {
      if (err instanceof ApiError) {
        setServerError(err.message);
      } else {
        Alert.alert('Registration Failed', err.message || 'Something went wrong');
      }
    } finally {
      setLoading(false);
    }
  };

  // ─── Render ───────────────────────────────────────────────────────────────
  return (
    <KeyboardAvoidingView
      style={[styles.flex, { backgroundColor: theme.colors.background }]}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
        <View style={styles.header}>
          <Text style={[typography.h1, { color: theme.colors.primary }]}>Create Account</Text>
          <Text
            style={[typography.body, { color: theme.colors.textSecondary, marginTop: spacing.sm }]}
          >
            {step === 1 && 'Start tracking prices today'}
            {step === 2 && 'Check your email for a verification code'}
            {step === 3 && 'Set your preferences'}
          </Text>
          {/* Step indicator */}
          <View style={styles.stepRow}>
            {[1, 2, 3].map((s) => (
              <View
                key={s}
                style={[
                  styles.stepDot,
                  {
                    backgroundColor: s <= step ? theme.colors.primary : theme.colors.border,
                  },
                ]}
              />
            ))}
          </View>
        </View>

        {/* ── Step 1: Email + Password ── */}
        {step === 1 && (
          <View style={styles.form}>
            <Controller
              control={control}
              name="email"
              render={({ field: { onChange, onBlur, value } }) => (
                <Input
                  label="Email"
                  value={value}
                  onChangeText={onChange}
                  onBlur={onBlur}
                  placeholder="your@email.com"
                  keyboardType="email-address"
                  autoCapitalize="none"
                  autoComplete="email"
                  textContentType="emailAddress"
                  error={errors.email?.message}
                />
              )}
            />
            <Controller
              control={control}
              name="password"
              render={({ field: { onChange, onBlur, value } }) => (
                <Input
                  label="Password"
                  value={value}
                  onChangeText={onChange}
                  onBlur={onBlur}
                  placeholder="Min. 8 characters"
                  secureTextEntry
                  autoComplete="new-password"
                  containerStyle={{ marginTop: spacing.lg }}
                  error={errors.password?.message}
                />
              )}
            />
            <Text
              style={[
                typography.caption,
                { color: theme.colors.textSecondary, marginTop: spacing.xs },
              ]}
            >
              At least 8 characters, one lowercase letter, one uppercase letter, and one number
            </Text>
            <Controller
              control={control}
              name="confirmPassword"
              render={({ field: { onChange, onBlur, value } }) => (
                <Input
                  label="Confirm Password"
                  value={value}
                  onChangeText={onChange}
                  onBlur={onBlur}
                  placeholder="Re-enter your password"
                  secureTextEntry
                  autoComplete="new-password"
                  containerStyle={{ marginTop: spacing.lg }}
                  error={errors.confirmPassword?.message}
                />
              )}
            />
            {serverError ? (
              <Text
                style={[
                  typography.caption,
                  { color: theme.colors.destructive, marginTop: spacing.sm },
                ]}
              >
                {serverError}
              </Text>
            ) : null}
            <Button
              title="Continue"
              onPress={handleSubmit(onCredentialsSubmit)}
              loading={loading}
              fullWidth
              style={{ marginTop: spacing['2xl'] }}
            />
          </View>
        )}

        {/* ── Step 2: Verification Code ── */}
        {step === 2 && (
          <View style={styles.form}>
            <Text
              style={[
                typography.body,
                {
                  color: theme.colors.textSecondary,
                  textAlign: 'center',
                  marginBottom: spacing.xl,
                },
              ]}
            >
              We sent a 6-digit code to{'\n'}
              <Text style={[typography.bodyMedium, { color: theme.colors.text }]}>
                {credentials.email}
              </Text>
            </Text>
            <View style={styles.codeRow}>
              {codeDigits.map((digit, i) => (
                <RNTextInput
                  key={i}
                  ref={(ref) => {
                    codeInputRefs.current[i] = ref;
                  }}
                  value={digit}
                  onChangeText={(text) => handleCodeChange(text, i)}
                  onKeyPress={({ nativeEvent }) => handleCodeKeyPress(nativeEvent.key, i)}
                  keyboardType="number-pad"
                  maxLength={1}
                  selectTextOnFocus
                  style={[
                    styles.codeInput,
                    {
                      borderColor: digit ? theme.colors.primary : theme.colors.border,
                      color: theme.colors.text,
                      backgroundColor: theme.colors.surface ?? theme.colors.background,
                    },
                  ]}
                />
              ))}
            </View>
            {serverError ? (
              <Text
                style={[
                  typography.caption,
                  { color: theme.colors.destructive, textAlign: 'center', marginTop: spacing.sm },
                ]}
              >
                {serverError}
              </Text>
            ) : null}
            <Button
              title="Verify & Continue"
              onPress={onVerifyCode}
              loading={loading}
              fullWidth
              style={{ marginTop: spacing['2xl'] }}
            />
            <TouchableOpacity
              onPress={resendCode}
              disabled={loading || resendCooldown > 0}
              style={{ marginTop: spacing.lg }}
            >
              <Text
                style={[
                  typography.caption,
                  {
                    color: resendCooldown > 0 ? theme.colors.textSecondary : theme.colors.primary,
                    textAlign: 'center',
                  },
                ]}
              >
                {resendCooldown > 0
                  ? `Resend code in ${resendCooldown}s`
                  : "Didn't receive the code? Resend"}
              </Text>
            </TouchableOpacity>
          </View>
        )}

        {/* ── Step 3: Preferences ── */}
        {step === 3 && (
          <View style={styles.form}>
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
              We use your live location to find nearby stores and provide accurate price comparisons
              in your area.
            </Text>
            <TouchableOpacity
              onPress={() => setLocationConsent((prev) => !prev)}
              activeOpacity={0.7}
            >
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
                      Your location data is only used to show nearby stores and will not be shared
                      with third parties.
                    </Text>
                  </View>
                </View>
              </Card>
            </TouchableOpacity>

            {locationConsent && (
              <View style={{ marginTop: spacing.md }}>
                <Text
                  style={[
                    typography.caption,
                    { color: theme.colors.textSecondary, marginBottom: spacing.xs },
                  ]}
                >
                  Address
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
                      backgroundColor: theme.colors.card,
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
                  <Text
                    style={[typography.caption, { color: theme.colors.textSecondary, flex: 1 }]}
                  >
                    Tap on the map to drop a pin, or drag the pin to adjust.
                  </Text>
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
                        onDragEnd={(event: MarkerDragEvent) => {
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
              </View>
            )}

            {serverError ? (
              <Text
                style={[
                  typography.caption,
                  { color: theme.colors.destructive, marginTop: spacing.sm },
                ]}
              >
                {serverError}
              </Text>
            ) : null}
            <Button
              title="Create Account"
              onPress={onCreateAccount}
              loading={loading}
              disabled={!locationConsent}
              fullWidth
              style={{ marginTop: spacing['2xl'] }}
            />
          </View>
        )}

        <View style={styles.footer}>
          <Text style={[typography.body, { color: theme.colors.textSecondary }]}>
            Already have an account?{' '}
          </Text>
          <Link
            href="/(auth)/login"
            style={[
              typography.bodySemibold,
              { color: colors.primary[500], textDecorationLine: 'underline' },
            ]}
          >
            Sign In
          </Link>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  scroll: {
    flexGrow: 1,
    justifyContent: 'center',
    padding: spacing['2xl'],
  },
  header: {
    alignItems: 'center',
    marginBottom: spacing['3xl'],
  },
  stepRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: spacing.lg,
  },
  stepDot: {
    width: 32,
    height: 4,
    borderRadius: 2,
  },
  form: {},
  codeRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 10,
  },
  codeInput: {
    width: 46,
    height: 54,
    borderRadius: 10,
    borderWidth: 2,
    fontSize: 22,
    fontWeight: '700',
    textAlign: 'center',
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
  footer: {
    flexDirection: 'row',
    justifyContent: 'center',
    marginTop: spacing['3xl'],
  },
});
