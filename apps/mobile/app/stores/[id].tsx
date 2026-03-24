import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ActivityIndicator,
  Image,
  TouchableOpacity,
} from 'react-native';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import MapView, { Marker, Region } from 'react-native-maps';
import * as Location from 'expo-location';
import { ArrowLeft, MapPin, Store } from 'lucide-react-native';
import { Card, EmptyState } from '@/components/ui';
import { useStore, useStores, useSupermarkets } from '@/hooks/use-retailers';
import { getSupermarketImage } from '@/lib/supermarket-branding';
import { calculateDistanceKm, formatDistanceKm } from '@/lib/utils';
import { radius, shadows, spacing, typography, useTheme } from '@/lib/theme';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { Store as RetailStore } from '@/types';

const DEFAULT_REGION: Region = {
  latitude: 3.139,
  longitude: 101.6869,
  latitudeDelta: 0.2,
  longitudeDelta: 0.2,
};

const NEARBY_RADIUS_KM = 15;

type NearbyMapStore = RetailStore & {
  distanceKm: number;
  supermarketName: string | null;
};

export default function StoreMapDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const mapRef = useRef<MapView>(null);
  const [userLocation, setUserLocation] = useState<{ latitude: number; longitude: number } | null>(
    null,
  );
  const [locationDenied, setLocationDenied] = useState(false);

  const { data: store, isLoading: storeLoading } = useStore(id);
  const { data: storesData } = useStores({ page: 1, limit: 1000 });
  const { data: supermarketsData } = useSupermarkets();

  useEffect(() => {
    let active = true;

    (async () => {
      try {
        const permission = await Location.requestForegroundPermissionsAsync();
        if (!active) return;

        if (permission.status !== 'granted') {
          setLocationDenied(true);
          return;
        }

        const position = await Location.getCurrentPositionAsync({});
        if (!active) return;

        setUserLocation({
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
        });
        setLocationDenied(false);
      } catch {
        if (!active) return;
        setLocationDenied(true);
      }
    })();

    return () => {
      active = false;
    };
  }, []);

  const supermarketsById = useMemo(() => {
    const items = supermarketsData?.data ?? [];
    return new Map(items.map((supermarket) => [supermarket.supermarketId, supermarket]));
  }, [supermarketsData?.data]);

  const storeSupermarket = store ? supermarketsById.get(store.supermarketId) ?? null : null;
  const selectedStoreLogo = getSupermarketImage(storeSupermarket?.name);
  const distanceFromUserKm = useMemo(() => {
    if (!userLocation || store?.lat == null || store.lon == null) return null;
    return calculateDistanceKm(userLocation, {
      latitude: store.lat,
      longitude: store.lon,
    });
  }, [store, userLocation]);

  const nearbyStores = useMemo<NearbyMapStore[]>(() => {
    if (store?.lat == null || store?.lon == null) return [];

    const allStores = storesData?.data ?? [];

    return allStores
      .filter(
        (candidate) =>
          candidate.storeId !== store.storeId &&
          candidate.lat != null &&
          candidate.lon != null,
      )
      .map((candidate) => ({
        ...candidate,
        distanceKm: calculateDistanceKm(
          { latitude: store.lat!, longitude: store.lon! },
          { latitude: candidate.lat!, longitude: candidate.lon! },
        ),
        supermarketName: supermarketsById.get(candidate.supermarketId)?.name ?? null,
      }))
      .filter((candidate) => candidate.distanceKm <= NEARBY_RADIUS_KM)
      .sort((a, b) => a.distanceKm - b.distanceKm);
  }, [store, storesData?.data, supermarketsById]);

  useEffect(() => {
    if (store?.lat == null || store?.lon == null) return;

    const coordinates = [
      { latitude: store.lat, longitude: store.lon },
      ...nearbyStores.map((candidate) => ({
        latitude: candidate.lat!,
        longitude: candidate.lon!,
      })),
    ];

    if (userLocation) {
      coordinates.push(userLocation);
    }

    const timer = setTimeout(() => {
      if (coordinates.length === 1) {
        mapRef.current?.animateToRegion(
          {
            latitude: coordinates[0].latitude,
            longitude: coordinates[0].longitude,
            latitudeDelta: 0.03,
            longitudeDelta: 0.03,
          },
          450,
        );
        return;
      }

      mapRef.current?.fitToCoordinates(coordinates, {
        edgePadding: {
          top: 80,
          right: 60,
          bottom: 220,
          left: 60,
        },
        animated: true,
      });
    }, 350);

    return () => clearTimeout(timer);
  }, [nearbyStores, store, userLocation]);

  if (storeLoading) {
    return (
      <View style={[styles.center, { backgroundColor: theme.colors.background }]}>
        <ActivityIndicator size="large" color={theme.colors.primary} />
      </View>
    );
  }

  if (!store) {
    return <EmptyState title="Store Not Found" description="This store doesn't exist" />;
  }

  if (store.lat == null || store.lon == null) {
    return (
      <>
        <Stack.Screen options={{ title: store.name }} />
        <View
          style={[styles.center, { backgroundColor: theme.colors.background, padding: spacing.lg }]}
        >
          <EmptyState
            title="Location Unavailable"
            description="This store doesn't have map coordinates yet."
          />
        </View>
      </>
    );
  }

  return (
    <>
      <Stack.Screen options={{ title: store.name }} />
      <View style={[styles.container, { backgroundColor: theme.colors.background }]}>
        <TouchableOpacity
          activeOpacity={0.85}
          onPress={() => router.back()}
          style={[
            styles.backButton,
            {
              top: insets.top + spacing.sm,
              backgroundColor: 'rgba(255,255,255,0.96)',
              borderColor: theme.colors.borderLight,
              ...shadows.md,
            },
          ]}
        >
          <ArrowLeft size={18} color={theme.colors.text} />
        </TouchableOpacity>

        <MapView ref={mapRef} style={styles.map} initialRegion={DEFAULT_REGION}>
          {userLocation ? (
            <Marker coordinate={userLocation} title="Your location" tracksViewChanges={false}>
              <UserLocationMarker />
            </Marker>
          ) : null}

          <Marker
            coordinate={{ latitude: store.lat, longitude: store.lon }}
            title={store.name}
            description={store.address ?? undefined}
          >
            <StoreMarker
              logo={selectedStoreLogo}
              themeTextColor={theme.colors.text}
              highlighted
            />
          </Marker>

          {nearbyStores.map((candidate) => (
            <Marker
              key={candidate.storeId}
              coordinate={{ latitude: candidate.lat!, longitude: candidate.lon! }}
              title={candidate.name}
              description={candidate.address ?? candidate.supermarketName ?? undefined}
            >
              <StoreMarker
                logo={getSupermarketImage(candidate.supermarketName)}
                themeTextColor={theme.colors.text}
              />
            </Marker>
          ))}
        </MapView>

        <View style={styles.overlay}>
          <Card
            style={
              [
                styles.summaryCard,
                {
                  ...shadows.lg,
                  backgroundColor: theme.colors.background,
                  borderColor: theme.colors.border,
                },
              ] as any
            }
          >
            <View style={[styles.sheetHandle, { backgroundColor: theme.colors.border }]} />

            <View style={styles.summaryHeader}>
              <View style={styles.summaryIdentity}>
                <View
                  style={[
                    styles.summaryLogoWrap,
                    {
                      backgroundColor: theme.colors.surface,
                      borderColor: theme.colors.borderLight,
                    },
                  ]}
                >
                  {selectedStoreLogo ? (
                    <Image
                      source={selectedStoreLogo}
                      style={styles.summaryLogo}
                      resizeMode="cover"
                    />
                  ) : (
                    <Store size={24} color={theme.colors.primary} />
                  )}
                </View>

                <View style={styles.summaryTitleWrap}>
                  <Text style={[typography.small, { color: theme.colors.textSecondary }]}>
                    Selected store
                  </Text>
                  <Text style={[typography.h3, { color: theme.colors.text }]}>{store.name}</Text>
                  <Text style={[typography.captionMedium, { color: theme.colors.textSecondary }]}>
                    {storeSupermarket?.name ?? 'Supermarket'}
                  </Text>
                </View>
              </View>

              <View
                style={[
                  styles.distanceBadge,
                  {
                    backgroundColor: theme.colors.surface,
                    borderColor: theme.colors.borderLight,
                  },
                ]}
              >
                <MapPin size={13} color={theme.colors.primary} />
                <Text
                  style={[typography.captionMedium, { color: theme.colors.text }]}
                  numberOfLines={1}
                >
                  {distanceFromUserKm != null
                    ? formatDistanceKm(distanceFromUserKm)
                    : locationDenied
                      ? 'Location off'
                      : userLocation
                        ? 'Distance unavailable'
                        : 'Loading distance'}
                </Text>
              </View>
            </View>

            {store.address ? (
              <View
                style={[
                  styles.addressCard,
                  {
                    backgroundColor: theme.colors.surface,
                    borderColor: theme.colors.borderLight,
                  },
                ]}
              >
                <Text style={[typography.small, { color: theme.colors.textSecondary }]}>
                  Address
                </Text>
                <Text style={[typography.captionMedium, { color: theme.colors.text }]}>
                  {store.address}
                </Text>
              </View>
            ) : null}

            <View
              style={[
                styles.metaCard,
                {
                  backgroundColor: theme.colors.surface,
                  borderColor: theme.colors.borderLight,
                },
              ]}
            >
              <Text style={[typography.small, { color: theme.colors.textSecondary }]}>
                Opening hours
              </Text>
              <Text style={[typography.bodySemibold, { color: theme.colors.text }]}>
                {store.openingHours?.trim() || 'Hours unavailable'}
              </Text>
            </View>
          </Card>
        </View>
      </View>
    </>
  );
}

function StoreMarker({
  logo,
  highlighted = false,
  themeTextColor,
}: {
  logo: ReturnType<typeof getSupermarketImage>;
  highlighted?: boolean;
  themeTextColor: string;
}) {
  return (
    <View style={styles.markerWrap}>
      <View
        style={[
          styles.markerShell,
          highlighted ? styles.markerShellSelected : styles.markerShellNearby,
        ]}
      >
        {logo ? (
          <Image source={logo} style={styles.markerLogo} resizeMode="cover" />
        ) : (
          <Store size={highlighted ? 24 : 20} color={highlighted ? '#FFFFFF' : themeTextColor} />
        )}
      </View>
    </View>
  );
}

function UserLocationMarker() {
  return (
    <View style={styles.userMarkerWrap}>
      <View style={styles.userMarkerHalo} />
      <View style={styles.userMarkerRing}>
        <View style={styles.userMarkerCore} />
      </View>
      <View style={styles.userMarkerPointer} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  backButton: {
    position: 'absolute',
    left: spacing.lg,
    zIndex: 2,
    width: 44,
    height: 44,
    borderRadius: 22,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  map: {
    flex: 1,
  },
  overlay: {
    position: 'absolute',
    left: spacing.lg,
    right: spacing.lg,
    bottom: spacing.lg,
  },
  summaryCard: {
    borderWidth: 1,
    borderRadius: 24,
    padding: spacing.lg,
    gap: spacing.md,
  },
  sheetHandle: {
    alignSelf: 'center',
    width: 48,
    height: 5,
    borderRadius: radius.full,
    marginTop: -4,
  },
  summaryHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  summaryIdentity: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  summaryLogoWrap: {
    width: 56,
    height: 56,
    borderRadius: 16,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 0,
    overflow: 'hidden',
  },
  summaryLogo: {
    width: '100%',
    height: '100%',
  },
  summaryTitleWrap: {
    flex: 1,
    gap: 3,
  },
  distanceBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: spacing.sm,
    paddingVertical: 6,
    borderRadius: radius.full,
    borderWidth: 1,
    maxWidth: 132,
  },
  addressCard: {
    gap: 2,
    borderWidth: 1,
    borderRadius: 18,
    padding: spacing.md,
  },
  metaCard: {
    width: '100%',
    gap: 4,
    borderWidth: 1,
    borderRadius: 18,
    padding: spacing.md,
  },
  markerWrap: {
    alignItems: 'center',
  },
  markerShell: {
    width: 60,
    height: 60,
    borderRadius: 30,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 6,
    elevation: 5,
  },
  markerShellSelected: {
    backgroundColor: '#FFFFFF',
    borderColor: '#DC2626',
  },
  markerShellNearby: {
    backgroundColor: '#FFFFFF',
    borderColor: '#E5E7EB',
  },
  markerLogo: {
    width: '100%',
    height: '100%',
  },
  userMarkerWrap: {
    alignItems: 'center',
  },
  userMarkerHalo: {
    position: 'absolute',
    top: -10,
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: 'rgba(37, 99, 235, 0.16)',
  },
  userMarkerRing: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: '#FFFFFF',
    borderWidth: 4,
    borderColor: '#2563EB',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#1D4ED8',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.18,
    shadowRadius: 3,
    elevation: 4,
  },
  userMarkerCore: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: '#2563EB',
  },
  userMarkerPointer: {
    width: 0,
    height: 0,
    borderLeftWidth: 6,
    borderRightWidth: 6,
    borderTopWidth: 10,
    borderLeftColor: 'transparent',
    borderRightColor: 'transparent',
    borderTopColor: '#2563EB',
    marginTop: -1,
  },
});
