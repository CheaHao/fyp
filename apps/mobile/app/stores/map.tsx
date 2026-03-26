import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import {
  View,
  Text,
  Image,
  SectionList,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  ImageSourcePropType,
  TextInput,
} from 'react-native';
import { Stack } from 'expo-router';
import MapView, { Marker, Region } from 'react-native-maps';
import * as Location from 'expo-location';
import { ChevronDown, List, Map as MapIcon, Store as StoreIcon } from 'lucide-react-native';
import { useTheme, typography, spacing, radius } from '@/lib/theme';
import { useStores, useSupermarkets } from '@/hooks/use-retailers';
import { Card } from '@/components/ui';
import { getSupermarketImage } from '@/lib/supermarket-branding';
import { calculateDistanceKm, formatDistanceKm } from '@/lib/utils';
import type { Store as RetailStore } from '@/types';

const KL_REGION: Region = {
  latitude: 3.139,
  longitude: 101.6869,
  latitudeDelta: 0.2,
  longitudeDelta: 0.2,
};

type StoreWithDetails = RetailStore & {
  distanceKm: number | null;
  supermarketName: string;
  supermarketLogo: ImageSourcePropType | null;
};

type StoreSection = {
  supermarketId: string;
  supermarketName: string;
  supermarketLogo: ImageSourcePropType | null;
  data: StoreWithDetails[];
};

type RenderSection = StoreSection & {
  totalStores: number;
  isExpanded: boolean;
};

export default function StoreLocatorScreen() {
  const theme = useTheme();
  const mapRef = useRef<MapView>(null);
  const [showMap, setShowMap] = useState(true);
  const [region, setRegion] = useState(KL_REGION);
  const [userLocation, setUserLocation] = useState<{ latitude: number; longitude: number } | null>(
    null,
  );
  const { data: storesData, isLoading } = useStores({ page: 1, limit: 1000 });
  const { data: smData } = useSupermarkets();

  const stores = storesData?.data ?? [];
  const supermarketsById = useMemo(() => {
    const supermarkets = smData?.data ?? [];
    return new Map(supermarkets.map((supermarket) => [supermarket.supermarketId, supermarket]));
  }, [smData?.data]);
  const [expandedSections, setExpandedSections] = useState(() => new Set<string>());
  const [distanceLimitText, setDistanceLimitText] = useState('');

  const toggleSection = useCallback((sectionId: string) => {
    setExpandedSections((prev) => {
      const next = new Set(prev);
      if (next.has(sectionId)) {
        next.delete(sectionId);
      } else {
        next.add(sectionId);
      }
      return next;
    });
  }, []);

  useEffect(() => {
    (async () => {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') return;
      const loc = await Location.getCurrentPositionAsync({});
      const currentLocation = {
        latitude: loc.coords.latitude,
        longitude: loc.coords.longitude,
      };
      const newRegion: Region = {
        latitude: currentLocation.latitude,
        longitude: currentLocation.longitude,
        latitudeDelta: 0.05,
        longitudeDelta: 0.05,
      };
      setUserLocation(currentLocation);
      setRegion(newRegion);
      mapRef.current?.animateToRegion(newRegion, 500);
    })();
  }, []);

  const storesBySupermarket = useMemo<StoreSection[]>(() => {
    const grouped = new Map<string, StoreWithDetails[]>();

    for (const store of stores) {
      const supermarket = supermarketsById.get(store.supermarketId);
      const supermarketName = supermarket?.name?.trim() || 'Supermarket';
      const supermarketLogo = getSupermarketImage(supermarketName);
      const distanceKm =
        userLocation && store.lat != null && store.lon != null
          ? calculateDistanceKm(userLocation, {
              latitude: store.lat,
              longitude: store.lon,
            })
          : null;

      const entry = grouped.get(store.supermarketId) ?? [];
      entry.push({
        ...store,
        distanceKm,
        supermarketName,
        supermarketLogo,
      });
      grouped.set(store.supermarketId, entry);
    }

    return Array.from(grouped.entries())
      .map(([supermarketId, sectionStores]) => {
        const firstStore = sectionStores[0];
        const sortedStores = [...sectionStores].sort((a, b) => {
          if (a.distanceKm != null && b.distanceKm != null && a.distanceKm !== b.distanceKm) {
            return a.distanceKm - b.distanceKm;
          }
          if (a.distanceKm != null && b.distanceKm == null) return -1;
          if (a.distanceKm == null && b.distanceKm != null) return 1;
          return a.name.localeCompare(b.name);
        });

        return {
          supermarketId,
          supermarketName: firstStore?.supermarketName ?? 'Supermarket',
          supermarketLogo: firstStore?.supermarketLogo ?? null,
          data: sortedStores,
        };
      })
      .sort((a, b) => a.supermarketName.localeCompare(b.supermarketName));
  }, [stores, supermarketsById, userLocation]);

  const distanceFilter = useMemo<number | null>(() => {
    const trimmed = distanceLimitText.trim();
    if (trimmed === '') return null;
    const parsed = Number(trimmed);
    return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
  }, [distanceLimitText]);

  const filteredSections = useMemo<StoreSection[]>(() => {
    if (distanceFilter == null) {
      return storesBySupermarket;
    }
    return storesBySupermarket
      .map((section) => ({
        ...section,
        data: section.data.filter(
          (store) => store.distanceKm != null && store.distanceKm <= distanceFilter,
        ),
      }))
      .filter((section) => section.data.length > 0);
  }, [storesBySupermarket, distanceFilter]);

  const sectionsForList = useMemo<RenderSection[]>(
    () =>
      filteredSections.map((section) => {
        const expanded = expandedSections.has(section.supermarketId);
        return {
          ...section,
          data: expanded ? section.data : [],
          totalStores: section.data.length,
          isExpanded: expanded,
        };
      }),
    [filteredSections, expandedSections],
  );

  const emptyMessage =
    distanceFilter != null
      ? 'No stores found within the selected distance.'
      : 'No stores available.';

  return (
    <>
      <Stack.Screen options={{ title: 'Store Locator' }} />
      <View style={[styles.flex, { backgroundColor: theme.colors.background }]}>
        {/* Toggle */}
        <View
          style={[
            styles.toggle,
            { backgroundColor: theme.colors.surface, borderColor: theme.colors.border },
          ]}
        >
          <TouchableOpacity
            style={[styles.toggleBtn, showMap && { backgroundColor: theme.colors.primary }]}
            onPress={() => setShowMap(true)}
          >
            <MapIcon size={16} color={showMap ? '#fff' : theme.colors.text} />
            <Text
              style={[typography.captionMedium, { color: showMap ? '#fff' : theme.colors.text }]}
            >
              Map
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.toggleBtn, !showMap && { backgroundColor: theme.colors.primary }]}
            onPress={() => setShowMap(false)}
          >
            <List size={16} color={!showMap ? '#fff' : theme.colors.text} />
            <Text
              style={[typography.captionMedium, { color: !showMap ? '#fff' : theme.colors.text }]}
            >
              List
            </Text>
          </TouchableOpacity>
        </View>

        {showMap ? (
          <MapView
            ref={mapRef}
            style={styles.map}
            initialRegion={region}
            showsUserLocation
            showsMyLocationButton
          >
            {stores
              .filter((s) => s.lat != null && s.lon != null)
              .map((store) => {
                const supermarketName = supermarketsById.get(store.supermarketId)?.name ?? null;
                return (
                <Marker
                  key={store.storeId}
                  tracksViewChanges={false}
                  coordinate={{
                    latitude: store.lat!,
                    longitude: store.lon!,
                  }}
                  title={store.name}
                  description={store.address ?? undefined}
                >
                  <StoreMarker
                    logo={getSupermarketImage(supermarketName)}
                    themeTextColor={theme.colors.text}
                  />
                </Marker>
                );
              })}
          </MapView>
        ) : isLoading ? (
          <View style={styles.center}>
            <ActivityIndicator size="large" color={theme.colors.primary} />
          </View>
        ) : (
          <>
            <View style={styles.filtersSection}>
              <Text style={[typography.captionMedium, { color: theme.colors.textSecondary }]}>
                Distance filter (km)
              </Text>
              <TextInput
                value={distanceLimitText}
                onChangeText={setDistanceLimitText}
                placeholder="Enter a number (leave empty for all stores)"
                keyboardType="numeric"
                placeholderTextColor={theme.colors.textSecondary}
                style={[
                  styles.filterInput,
                  {
                    borderColor: theme.colors.border,
                    backgroundColor: theme.colors.surface,
                    color: theme.colors.text,
                  },
                ]}
              />
            </View>
            <SectionList
              sections={sectionsForList}
              keyExtractor={(item) => item.storeId}
              contentContainerStyle={styles.list}
              stickySectionHeadersEnabled={false}
              renderSectionHeader={({ section }) => (
                <TouchableOpacity
                  activeOpacity={0.85}
                  onPress={() => toggleSection(section.supermarketId)}
                  style={[
                    styles.sectionHeaderCard,
                    {
                      backgroundColor: theme.colors.surface,
                      borderColor: theme.colors.border,
                    },
                  ]}
                >
                  <View
                    style={[
                      styles.sectionLogoWrap,
                      {
                        backgroundColor: theme.colors.background,
                        borderColor: theme.colors.borderLight,
                      },
                    ]}
                  >
                    {section.supermarketLogo ? (
                      <Image
                        source={section.supermarketLogo}
                        style={styles.sectionLogo}
                        resizeMode="cover"
                      />
                    ) : (
                      <StoreIcon size={20} color={theme.colors.primary} />
                    )}
                  </View>
                  <View style={styles.sectionInfoRow}>
                    <View style={styles.sectionHeaderInfo}>
                      <Text style={[typography.h3, { color: theme.colors.text }]}>
                        {section.supermarketName}
                      </Text>
                      <Text style={[typography.caption, { color: theme.colors.textSecondary }]}>
                        {section.totalStores} {section.totalStores === 1 ? 'store' : 'stores'}
                      </Text>
                    </View>
                    <ChevronDown
                      size={18}
                      color={theme.colors.textSecondary}
                      style={{
                        transform: [{ rotate: section.isExpanded ? '180deg' : '0deg' }],
                      }}
                    />
                  </View>
                </TouchableOpacity>
              )}
              renderItem={({ item }) => (
                <Card
                  style={[
                    styles.storeCard,
                    {
                      backgroundColor: theme.colors.background,
                      borderColor: theme.colors.border,
                    },
                  ]}
                >
                  <View style={styles.storeContent}>
                    <Text style={[typography.bodySemibold, { color: theme.colors.text }]}>
                      {item.name}
                    </Text>
                    {item.address && (
                      <Text
                        numberOfLines={2}
                        style={[typography.body, { color: theme.colors.textSecondary }]}
                      >
                        {item.address}
                      </Text>
                    )}
                    <Text style={[typography.caption, { color: theme.colors.textSecondary }]}>
                      {item.distanceKm != null
                        ? formatDistanceKm(item.distanceKm)
                        : 'Distance unavailable'}
                    </Text>
                  </View>
                </Card>
              )}
              ListEmptyComponent={
                <View style={styles.center}>
                  <Text style={[typography.bodyMedium, { color: theme.colors.textSecondary }]}>
                    {emptyMessage}
                  </Text>
                </View>
              }
            />
          </>
        )}
      </View>
    </>
  );
}

function StoreMarker({
  logo,
  themeTextColor,
}: {
  logo: ImageSourcePropType | null;
  themeTextColor: string;
}) {
  return (
    <View style={styles.markerWrap}>
      <View style={styles.markerShell}>
        {logo ? (
          <Image source={logo} style={styles.markerLogo} resizeMode="cover" />
        ) : (
          <StoreIcon size={20} color={themeTextColor} />
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  toggle: {
    flexDirection: 'row',
    margin: spacing.lg,
    borderRadius: radius.md,
    borderWidth: 1,
    overflow: 'hidden',
  },
  toggleBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: spacing.sm,
    gap: spacing.xs,
  },
  map: {
    flex: 1,
  },
  list: {
    padding: spacing.lg,
  },
  sectionHeaderCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    borderWidth: 1,
    borderRadius: radius.lg,
    padding: spacing.md,
    marginBottom: spacing.sm,
  },
  sectionLogoWrap: {
    width: 46,
    height: 46,
    borderRadius: 14,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  sectionLogo: {
    width: '100%',
    height: '100%',
  },
  sectionHeaderInfo: {
    gap: 2,
    flexGrow: 1,
  },
  sectionInfoRow: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  filtersSection: {
    paddingHorizontal: spacing.lg,
    marginBottom: spacing.sm,
  },
  filterInput: {
    borderWidth: 1,
    borderRadius: radius.lg,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
    marginTop: spacing.xs,
  },
  storeCard: {
    padding: spacing.md,
    marginBottom: spacing.sm,
    borderWidth: 1,
  },
  storeContent: {
    gap: spacing.xs,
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
    backgroundColor: '#FFFFFF',
    borderColor: '#E5E7EB',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 6,
    elevation: 5,
  },
  markerLogo: {
    width: '100%',
    height: '100%',
  },
});
