// Thin wrapper around Google Places Autocomplete (New) + Geocoding REST APIs.
// Uses EXPO_PUBLIC_GOOGLE_MAPS_API_KEY which must be Android/iOS-bundle-restricted
// in Google Cloud Console (otherwise anyone can extract it from the APK/IPA).

const API_KEY = process.env.EXPO_PUBLIC_GOOGLE_MAPS_API_KEY ?? '';

export interface PlaceSuggestion {
  placeId: string;
  mainText: string;
  secondaryText: string;
}

export interface PlaceLocation {
  lat: number;
  lng: number;
  formattedAddress: string;
}

export const isGooglePlacesEnabled = () => API_KEY.length > 0;

export async function fetchAutocomplete(input: string): Promise<PlaceSuggestion[]> {
  if (!API_KEY || input.trim().length < 2) return [];

  const response = await fetch('https://places.googleapis.com/v1/places:autocomplete', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-Goog-Api-Key': API_KEY,
    },
    body: JSON.stringify({
      input,
      includedRegionCodes: ['my'],
      languageCode: 'en',
    }),
  });

  if (!response.ok) return [];

  const data = (await response.json()) as {
    suggestions?: Array<{
      placePrediction?: {
        placeId: string;
        structuredFormat?: {
          mainText?: { text: string };
          secondaryText?: { text: string };
        };
      };
    }>;
  };

  return (data.suggestions ?? [])
    .map((s) => s.placePrediction)
    .filter((p): p is NonNullable<typeof p> => Boolean(p))
    .map((p) => ({
      placeId: p.placeId,
      mainText: p.structuredFormat?.mainText?.text ?? '',
      secondaryText: p.structuredFormat?.secondaryText?.text ?? '',
    }))
    .slice(0, 5);
}

export async function fetchPlaceDetails(placeId: string): Promise<PlaceLocation | null> {
  if (!API_KEY) return null;

  const response = await fetch(`https://places.googleapis.com/v1/places/${placeId}`, {
    headers: {
      'X-Goog-Api-Key': API_KEY,
      'X-Goog-FieldMask': 'location,formattedAddress',
    },
  });

  if (!response.ok) return null;

  const data = (await response.json()) as {
    location?: { latitude: number; longitude: number };
    formattedAddress?: string;
  };

  if (!data.location) return null;

  return {
    lat: data.location.latitude,
    lng: data.location.longitude,
    formattedAddress: data.formattedAddress ?? '',
  };
}

// Reverse geocode via Places API (New) instead of the legacy Geocoding API.
// Why: the legacy Geocoding API rejects referer/bundle-restricted keys with
// REQUEST_DENIED. Places API accepts them.
export let lastReverseGeocodeError: string | null = null;

export async function reverseGeocode(lat: number, lng: number): Promise<string | null> {
  lastReverseGeocodeError = null;
  if (!API_KEY) {
    lastReverseGeocodeError = 'EXPO_PUBLIC_GOOGLE_MAPS_API_KEY is empty';
    console.warn('[google-places]', lastReverseGeocodeError);
    return null;
  }

  for (const radius of [50, 200, 1000]) {
    const response = await fetch('https://places.googleapis.com/v1/places:searchNearby', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Goog-Api-Key': API_KEY,
        'X-Goog-FieldMask': 'places.formattedAddress',
      },
      body: JSON.stringify({
        locationRestriction: {
          circle: {
            center: { latitude: lat, longitude: lng },
            radius,
          },
        },
        maxResultCount: 1,
        languageCode: 'en',
      }),
    });

    if (!response.ok) {
      const text = await response.text().catch(() => '');
      lastReverseGeocodeError = `HTTP ${response.status}: ${text.slice(0, 300)}`;
      console.error('[google-places] reverseGeocode', lastReverseGeocodeError);
      return null;
    }

    const data = (await response.json()) as {
      places?: Array<{ formattedAddress?: string }>;
    };

    const formatted = data.places?.[0]?.formattedAddress;
    if (formatted) return formatted;
  }

  lastReverseGeocodeError = 'No nearby place found within 1km';
  console.warn('[google-places] reverseGeocode:', lastReverseGeocodeError);
  return null;
}
