import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  View,
  Text,
  Image,
  SectionList,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  ImageSourcePropType,
} from 'react-native';
import { Stack, useLocalSearchParams } from 'expo-router';
import MapView, { Marker, Region } from 'react-native-maps';
import * as Location from 'expo-location';
import { Info, MapPin, List, Map as MapIcon, Store as StoreIcon } from 'lucide-react-native';

import { useAidEligibleSupermarkets, useAidProgram } from '@/hooks/use-aid';
import { useStores, useSupermarkets } from '@/hooks/use-retailers';
import { useTheme, typography, spacing, radius } from '@/lib/theme';
import { Card, EmptyState } from '@/components/ui';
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

export default function EligibleSupermarketsMapScreen() {
  const theme = useTheme();
  const { programId } = useLocalSearchParams<{ programId: string }>();
  const mapRef = useRef<MapView>(null);
  const [showMap, setShowMap] = useState(true);
  const [region, setRegion] = useState(KL_REGION);
  const [userLocation, setUserLocation] = useState<{ latitude: number; longitude: number } | null>(
    null,
  );

  const { data: programData } = useAidProgram(programId);
  const { data: eligibleData, isLoading: eligibilityLoading } = useAidEligibleSupermarkets(programId);
  const { data: storesData, isLoading: storesLoading } = useStores({ page: 1, limit: 1000 });
  const { data: supermarketsData } = useSupermarkets();

  const stores = storesData?.data ?? [];
  const supermarketsById = useMemo(() => {
    const supermarkets = supermarketsData?.data ?? [];
    return new Map(supermarkets.map((supermarket) => [supermarket.supermarketId, supermarket]));
  }, [supermarketsData?.data]);

  const eligibleSupermarketIds = useMemo(() => {
    return new Set((eligibleData ?? []).filter((item) => item.eligible).map((item) => item.supermarketId));
  }, [eligibleData]);

  const eligibleStores = useMemo(
    () => stores.filter((store) => eligibleSupermarketIds.has(store.supermarketId)),
    [stores, eligibleSupermarketIds],
  );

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

    for (const store of eligibleStores) {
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
  }, [eligibleStores, supermarketsById, userLocation]);

  const loading = storesLoading || eligibilityLoading;

  const isSaraProgram = (() => {
    const value = `${programData?.name ?? ''} ${programData?.description ?? ''}`.toLowerCase();
    return value.includes('sara') || value.includes('sumbangan asas') || value.includes('rahmah');
  })();

  return (
    <>
      <Stack.Screen options={{ title: programData?.name ?? 'Eligible Supermarkets' }} />
      <View style={[styles.flex, { backgroundColor: theme.colors.background }]}>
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

        {isSaraProgram ? (
          <View style={styles.disclaimer}>
            <Info size={14} color="#f59e0b" style={{ marginTop: 1, flexShrink: 0 }} />
            <Text style={styles.disclaimerText}>
              <Text style={{ fontWeight: '600' }}>Disclaimer:</Text> This is only part of the list.
              For the full list of participating supermarkets, please visit the MySara official
              website.
            </Text>
          </View>
        ) : null}

        {showMap ? (
          <MapView
            ref={mapRef}
            style={styles.map}
            initialRegion={region}
            showsUserLocation
            showsMyLocationButton
          >
            {eligibleStores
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
                      logoName={supermarketName}
                      themeTextColor={theme.colors.text}
                    />
                  </Marker>
                );
              })}
          </MapView>
        ) : loading ? (
          <View style={styles.center}>
            <ActivityIndicator size="large" color={theme.colors.primary} />
          </View>
        ) : storesBySupermarket.length > 0 ? (
          <SectionList
            sections={storesBySupermarket}
            keyExtractor={(item) => item.storeId}
            contentContainerStyle={styles.list}
            stickySectionHeadersEnabled={false}
            renderSectionHeader={({ section }) => (
              <View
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
                      style={[
                        styles.sectionLogo,
                        section.supermarketName.toLowerCase().includes('lotus')
                          ? styles.sectionLogoLotus
                          : null,
                      ]}
                      resizeMode={
                        section.supermarketName.toLowerCase().includes('lotus') ? 'cover' : 'contain'
                      }
                    />
                  ) : (
                    <StoreIcon size={20} color={theme.colors.primary} />
                  )}
                </View>
                <View style={styles.sectionHeaderInfo}>
                  <Text style={[typography.bodyMedium, { color: theme.colors.text }]}>
                    {section.supermarketName}
                  </Text>
                  <Text style={[typography.caption, { color: theme.colors.textSecondary }]}>
                    Eligible supermarket
                  </Text>
                </View>
              </View>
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
                <View style={styles.storeRow}>
                  <View style={[styles.icon, { backgroundColor: theme.colors.primary + '10' }]}>
                    <MapPin size={18} color={theme.colors.primary} />
                  </View>
                  <View style={styles.storeInfo}>
                    <Text style={[typography.bodyMedium, { color: theme.colors.text }]}>
                      {item.name}
                    </Text>
                    <View style={styles.distanceRow}>
                      <MapPin size={12} color={theme.colors.textTertiary} />
                      <Text style={[typography.caption, { color: theme.colors.textSecondary }]}>
                        {item.distanceKm != null
                          ? formatDistanceKm(item.distanceKm)
                          : 'Distance unavailable'}
                      </Text>
                    </View>
                    {item.address && (
                      <Text
                        numberOfLines={2}
                        style={[typography.small, { color: theme.colors.textTertiary }]}
                      >
                        {item.address}
                      </Text>
                    )}
                  </View>
                </View>
              </Card>
            )}
            ListEmptyComponent={
              <EmptyState
                title="No eligible supermarkets found"
                description="No store records are linked to the eligible supermarkets for this program."
              />
            }
          />
        ) : (
          <EmptyState
            title="No eligible supermarkets found"
            description="No store records are linked to the eligible supermarkets for this program."
          />
        )}
      </View>
    </>
  );
}

function StoreMarker({
  logo,
  logoName,
  themeTextColor,
}: {
  logo: ImageSourcePropType | null;
  logoName: string | null;
  themeTextColor: string;
}) {
  const isLotus = logoName?.toLowerCase().includes('lotus') ?? false;

  return (
    <View style={styles.markerWrap}>
      <View style={styles.markerShell}>
        {logo ? (
          <Image
            source={logo}
            style={isLotus ? styles.markerLogoLotus : styles.markerLogo}
            resizeMode={isLotus ? 'cover' : 'contain'}
          />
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
  sectionLogoLotus: {
    width: '112%',
    height: '112%',
  },
  sectionHeaderInfo: {
    flex: 1,
    gap: 2,
  },
  storeCard: {
    padding: spacing.md,
    marginBottom: spacing.sm,
    borderWidth: 1,
  },
  storeRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  icon: {
    width: 36,
    height: 36,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: spacing.md,
  },
  storeInfo: {
    flex: 1,
    gap: 2,
  },
  distanceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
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
  markerLogoLotus: {
    width: '112%',
    height: '112%',
  },
  disclaimer: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.xs + 2,
    borderWidth: 1,
    borderColor: '#fde68a',
    backgroundColor: '#fffbeb',
    borderRadius: radius.lg,
    paddingHorizontal: spacing.sm + 2,
    paddingVertical: spacing.sm,
    marginHorizontal: spacing.lg,
    marginBottom: spacing.sm,
  },
  disclaimerText: {
    flex: 1,
    fontSize: 11,
    lineHeight: 16,
    color: '#92400e',
  },
});
