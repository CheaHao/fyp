'use client';

import dynamic from 'next/dynamic';
import { useEffect, useRef, useState } from 'react';
import { AlertCircle, Check, CheckCircle2, Crosshair, MapPin } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';
import { usePreferences, useUpdatePreferences } from '@/hooks/use-preferences';
import {
  fetchAutocomplete,
  fetchPlaceDetails,
  isGooglePlacesEnabled,
  reverseGeocode,
  type PlaceSuggestion,
} from '@/lib/google-places';
import type { DietaryTag } from '@/types';

const DynamicLocationPickerMap = dynamic(
  () =>
    import('@/components/auth/location-picker-map').then((module) => module.LocationPickerMap),
  {
    ssr: false,
    loading: () => <Skeleton className="h-64 w-full rounded-xl" />,
  },
);

const DIETARY_OPTIONS: { value: DietaryTag; label: string; description: string }[] = [
  { value: 'halal', label: 'Halal', description: 'Halal certified products only' },
  { value: 'no_pork', label: 'No Pork', description: 'Exclude pork products' },
  { value: 'no_beef', label: 'No Beef', description: 'Exclude beef products' },
  { value: 'vegetarian', label: 'Vegetarian', description: 'No meat, poultry, or seafood' },
  { value: 'pescatarian', label: 'Pescatarian', description: 'No meat or poultry (fish OK)' },
];

const RADIUS_OPTIONS = [5, 10, 20] as const;

function isPresetRadius(value: number) {
  return RADIUS_OPTIONS.includes(value as (typeof RADIUS_OPTIONS)[number]);
}

export default function PreferencesPage() {
  const { data: preferences, isLoading, error } = usePreferences();
  const updatePreferences = useUpdatePreferences();

  const [dietaryDraft, setDietaryDraft] = useState<DietaryTag[] | null>(null);
  const [radiusDraft, setRadiusDraft] = useState<number | null>(null);
  const [customRadiusDraft, setCustomRadiusDraft] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(
    null,
  );

  const [address, setAddress] = useState('');
  const [pinPosition, setPinPosition] = useState<[number, number] | null>(null);
  const [addressTouched, setAddressTouched] = useState(false);
  const [geoLocating, setGeoLocating] = useState(false);
  const [geoError, setGeoError] = useState('');
  const [suggestions, setSuggestions] = useState<PlaceSuggestion[]>([]);
  const [suggestionsOpen, setSuggestionsOpen] = useState(false);
  const suppressNextAutocompleteRef = useRef(false);
  const addressHydratedRef = useRef(false);

  const defaultDietary = (preferences?.dietaryPreferences as DietaryTag[] | null) ?? [];
  const defaultRadius = Number.parseFloat(preferences?.searchRadiusKm ?? '') || 10;
  const defaultCustomRadius = isPresetRadius(defaultRadius) ? '' : String(defaultRadius);

  const selectedDietary = dietaryDraft ?? defaultDietary;
  const selectedRadius = radiusDraft ?? defaultRadius;
  const customRadius = customRadiusDraft ?? defaultCustomRadius;

  useEffect(() => {
    if (addressHydratedRef.current || !preferences) return;
    addressHydratedRef.current = true;
    suppressNextAutocompleteRef.current = true;
    setAddress(preferences.address ?? '');
    if (preferences.lat != null && preferences.lng != null) {
      setPinPosition([preferences.lat, preferences.lng]);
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

    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const results = await fetchAutocomplete(address, controller.signal);
        setSuggestions(results);
        setSuggestionsOpen(results.length > 0);
      } catch {
        // ignore — likely aborted
      }
    }, 250);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [address]);

  function detectCurrentLocation() {
    if (typeof window === 'undefined' || !navigator.geolocation) {
      setGeoError('Geolocation is not supported by this browser');
      return;
    }
    setGeoError('');
    setGeoLocating(true);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const lat = pos.coords.latitude;
        const lng = pos.coords.longitude;
        setPinPosition([lat, lng]);
        setAddressTouched(true);
        setGeoLocating(false);
        const formatted = await reverseGeocode(lat, lng);
        if (formatted) {
          suppressNextAutocompleteRef.current = true;
          setAddress(formatted);
          setSuggestionsOpen(false);
        } else {
          setGeoError(
            'Could not look up address for this location. Check that the Geocoding API is enabled and the key allows your domain.',
          );
        }
      },
      (err) => {
        setGeoError(err.message || 'Failed to get current location');
        setGeoLocating(false);
      },
      { enableHighAccuracy: true, timeout: 10_000 },
    );
  }

  async function handlePinChange(next: [number, number]) {
    setPinPosition(next);
    setAddressTouched(true);
    const formatted = await reverseGeocode(next[0], next[1]);
    if (formatted) {
      suppressNextAutocompleteRef.current = true;
      setAddress(formatted);
      setSuggestionsOpen(false);
      setGeoError('');
    } else {
      setGeoError(
        'Could not look up address for this location. Check that the Geocoding API is enabled and the key allows your domain.',
      );
    }
  }

  async function handleSuggestionSelect(suggestion: PlaceSuggestion) {
    suppressNextAutocompleteRef.current = true;
    setAddressTouched(true);
    const composed = suggestion.secondaryText
      ? `${suggestion.mainText}, ${suggestion.secondaryText}`
      : suggestion.mainText;
    setAddress(composed);
    setSuggestionsOpen(false);
    setSuggestions([]);
    const place = await fetchPlaceDetails(suggestion.placeId);
    if (place) {
      setPinPosition([place.lat, place.lng]);
      if (place.formattedAddress) {
        setAddress(place.formattedAddress);
      }
    }
  }

  function toggleDietary(tag: DietaryTag) {
    setStatusMessage(null);
    setDietaryDraft((current) => {
      const activeDietary = current ?? defaultDietary;
      return activeDietary.includes(tag)
        ? activeDietary.filter((value) => value !== tag)
        : [...activeDietary, tag];
    });
  }

  function selectPresetRadius(value: number) {
    setStatusMessage(null);
    setRadiusDraft(value);
    setCustomRadiusDraft('');
  }

  function handleCustomRadiusChange(rawValue: string) {
    const value = rawValue.replace(/[^0-9]/g, '').slice(0, 4);
    setStatusMessage(null);
    setCustomRadiusDraft(value);
    if (value) {
      setRadiusDraft(Number.parseInt(value, 10));
    }
  }

  async function handleSave() {
    setStatusMessage(null);
    try {
      const trimmedAddress = address.trim();
      await updatePreferences.mutateAsync({
        dietaryPreferences: selectedDietary,
        searchRadiusKm: selectedRadius,
        address: trimmedAddress.length > 0 ? trimmedAddress : null,
        lat: pinPosition ? pinPosition[0] : null,
        lng: pinPosition ? pinPosition[1] : null,
      });

      setDietaryDraft(null);
      setRadiusDraft(null);
      setCustomRadiusDraft(null);
      setAddressTouched(false);
      setStatusMessage({ type: 'success', text: 'Preferences saved successfully.' });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to save preferences';
      setStatusMessage({ type: 'error', text: message });
    }
  }

  function clearAddress() {
    suppressNextAutocompleteRef.current = true;
    setAddress('');
    setPinPosition(null);
    setSuggestions([]);
    setSuggestionsOpen(false);
    setAddressTouched(true);
    setGeoError('');
  }

  return (
    <div className="min-h-screen bg-[radial-gradient(circle_at_top_right,rgba(132,204,22,0.16),transparent_45%),radial-gradient(circle_at_top_left,rgba(13,102,104,0.12),transparent_40%),linear-gradient(180deg,#f2fbf8_0%,#f7f8f4_46%,#f4f6f5_100%)] px-4 py-6 sm:px-6 sm:py-8">
      <div className="mx-auto max-w-5xl">
        <div className="overflow-hidden rounded-3xl border border-emerald-100 bg-white shadow-[0_22px_48px_rgba(5,33,35,0.1)]">
          <div className="bg-[linear-gradient(135deg,#0d6668_0%,#0b5a5d_53%,#094f53_100%)] px-6 py-8 text-emerald-50 sm:px-8">
            <h1 className="font-display text-3xl font-bold tracking-tight">Preferences</h1>
            <p className="mt-2 text-sm text-emerald-50/85">
              Help us personalise your experience. You can change these anytime.
            </p>
          </div>

          <div className="space-y-8 px-6 py-7 sm:px-8">
            {isLoading && (
              <div className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-600">
                Loading your preferences...
              </div>
            )}

            {!isLoading && error && (
              <div className="rounded-xl border border-destructive/25 bg-destructive/5 px-4 py-3 text-sm text-destructive">
                We could not load your preferences. Please refresh and try again.
              </div>
            )}

            {!isLoading && !error && (
              <>
                <section>
                  <h2 className="text-lg font-semibold text-emerald-950">Dietary Preferences</h2>
                  <div className="mt-3 grid gap-2 sm:grid-cols-2">
                    {DIETARY_OPTIONS.map((option) => {
                      const isSelected = selectedDietary.includes(option.value);
                      return (
                        <button
                          key={option.value}
                          type="button"
                          onClick={() => toggleDietary(option.value)}
                          className={`w-full rounded-xl border px-4 py-3 text-left transition-colors ${
                            isSelected
                              ? 'border-primary bg-primary/5 ring-1 ring-primary/20'
                              : 'border-slate-200 hover:border-slate-300'
                          }`}
                        >
                          <div className="flex items-start gap-3">
                            <span
                              className={`mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded border text-xs font-bold ${
                                isSelected
                                  ? 'border-primary bg-primary text-white'
                                  : 'border-slate-300 text-transparent'
                              }`}
                            >
                              <Check className="size-3" />
                            </span>
                            <span>
                              <span className="block text-sm font-semibold text-slate-900">{option.label}</span>
                              <span className="block text-xs text-slate-500">{option.description}</span>
                            </span>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </section>

                <section>
                  <h2 className="text-lg font-semibold text-emerald-950">Search Radius</h2>
                  <p className="mt-1 text-xs text-slate-500">
                    How far should we search for stores near you?
                  </p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    {RADIUS_OPTIONS.map((radius) => {
                      const isSelected = selectedRadius === radius && customRadius.length === 0;
                      return (
                        <button
                          key={`${radius}-km`}
                          type="button"
                          onClick={() => selectPresetRadius(radius)}
                          className={`rounded-full border px-4 py-2 text-sm font-semibold transition-colors ${
                            isSelected
                              ? 'border-primary bg-primary text-white'
                              : 'border-slate-300 text-slate-700 hover:border-slate-400'
                          }`}
                        >
                          {radius} km
                        </button>
                      );
                    })}
                  </div>

                  <div className="mt-3 flex items-center gap-2">
                    <Label htmlFor="custom-radius" className="text-sm">
                      Custom:
                    </Label>
                    <Input
                      id="custom-radius"
                      value={customRadius}
                      onChange={(event) => handleCustomRadiusChange(event.target.value)}
                      placeholder="e.g. 30"
                      inputMode="numeric"
                      className="h-10 w-24 text-center"
                    />
                    <span className="text-sm text-slate-600">km</span>
                  </div>
                </section>

                <section>
                  <h2 className="text-lg font-semibold text-emerald-950">Address</h2>
                  <p className="mt-1 text-xs text-slate-500">
                    Set your home address so we can show nearby stores and accurate price
                    comparisons in your area.
                  </p>

                  <div className="mt-3 space-y-3">
                    <div className="space-y-2">
                      <Label htmlFor="address" className="text-sm">
                        Address
                      </Label>
                      <div className="relative">
                        <Input
                          id="address"
                          value={address}
                          onChange={(event) => {
                            setStatusMessage(null);
                            setAddressTouched(true);
                            setAddress(event.target.value);
                          }}
                          onFocus={() => {
                            if (suggestions.length > 0) setSuggestionsOpen(true);
                          }}
                          onBlur={() => {
                            window.setTimeout(() => setSuggestionsOpen(false), 150);
                          }}
                          placeholder="Street, neighbourhood, city"
                          autoComplete="off"
                          className="h-10"
                        />
                        {suggestionsOpen && suggestions.length > 0 && (
                          <ul className="absolute z-10 mt-1 w-full overflow-hidden rounded-xl border border-slate-200 bg-white shadow-lg">
                            {suggestions.map((s) => (
                              <li key={s.placeId}>
                                <button
                                  type="button"
                                  onMouseDown={(event) => event.preventDefault()}
                                  onClick={() => handleSuggestionSelect(s)}
                                  className="flex w-full items-start gap-2 px-3 py-2.5 text-left transition-colors hover:bg-slate-50"
                                >
                                  <MapPin className="mt-0.5 size-4 shrink-0 text-slate-400" />
                                  <span className="flex-1">
                                    <span className="block text-sm font-medium text-slate-900">
                                      {s.mainText}
                                    </span>
                                    {s.secondaryText && (
                                      <span className="block text-xs text-slate-500">
                                        {s.secondaryText}
                                      </span>
                                    )}
                                  </span>
                                </button>
                              </li>
                            ))}
                          </ul>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="text-xs text-slate-500">
                        Click on the map to drop a pin, or drag the pin to adjust.
                      </p>
                      <div className="flex items-center gap-2">
                        {(address.length > 0 || pinPosition) && (
                          <button
                            type="button"
                            onClick={clearAddress}
                            className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition-colors hover:border-slate-300"
                          >
                            Clear
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={detectCurrentLocation}
                          disabled={geoLocating}
                          className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition-colors hover:border-slate-300 disabled:opacity-50"
                        >
                          <Crosshair className="size-3.5" />
                          {geoLocating ? 'Locating...' : 'Use current location'}
                        </button>
                      </div>
                    </div>

                    <DynamicLocationPickerMap
                      position={pinPosition}
                      onPositionChange={handlePinChange}
                    />

                    {pinPosition ? (
                      <p className="text-xs text-slate-500">
                        Pin: {pinPosition[0].toFixed(5)}, {pinPosition[1].toFixed(5)}
                      </p>
                    ) : null}
                    {geoError ? <p className="text-xs text-destructive">{geoError}</p> : null}
                    {addressTouched ? (
                      <p className="text-xs text-emerald-700">Unsaved address changes</p>
                    ) : null}
                  </div>
                </section>

                {statusMessage && (
                  <div
                    className={`flex items-start gap-2 rounded-xl border px-4 py-3 text-sm ${
                      statusMessage.type === 'success'
                        ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                        : 'border-destructive/25 bg-destructive/5 text-destructive'
                    }`}
                  >
                    {statusMessage.type === 'success' ? (
                      <CheckCircle2 className="mt-0.5 size-4 shrink-0" />
                    ) : (
                      <AlertCircle className="mt-0.5 size-4 shrink-0" />
                    )}
                    <p>{statusMessage.text}</p>
                  </div>
                )}

                <Button
                  type="button"
                  onClick={handleSave}
                  disabled={updatePreferences.isPending}
                  className="h-11 w-full text-sm font-semibold sm:w-auto sm:min-w-44"
                >
                  {updatePreferences.isPending ? 'Saving...' : 'Save Changes'}
                </Button>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
