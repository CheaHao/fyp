import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  Platform,
  Alert,
} from 'react-native';
import { Stack } from 'expo-router';
import MapView, { Marker, Region } from 'react-native-maps';
import * as Location from 'expo-location';
import { MapPin, List, Map } from 'lucide-react-native';
import { useTheme, typography, spacing, radius } from '@/lib/theme';
import { useStores, useSupermarkets } from '@/hooks/use-retailers';
import { Card, Badge } from '@/components/ui';

const KL_REGION: Region = {
  latitude: 3.139,
  longitude: 101.6869,
  latitudeDelta: 0.2,
  longitudeDelta: 0.2,
};

export default function StoreLocatorScreen() {
  const theme = useTheme();
  const mapRef = useRef<MapView>(null);
  const [showMap, setShowMap] = useState(true);
  const [region, setRegion] = useState(KL_REGION);
  const { data: storesData, isLoading } = useStores({ limit: 100 });
  const { data: smData } = useSupermarkets();

  const stores = storesData?.data ?? [];

  useEffect(() => {
    (async () => {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') return;
      const loc = await Location.getCurrentPositionAsync({});
      const newRegion: Region = {
        latitude: loc.coords.latitude,
        longitude: loc.coords.longitude,
        latitudeDelta: 0.05,
        longitudeDelta: 0.05,
      };
      setRegion(newRegion);
      mapRef.current?.animateToRegion(newRegion, 500);
    })();
  }, []);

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
            <Map size={16} color={showMap ? '#fff' : theme.colors.text} />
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
              .filter((s) => s.lat && s.lon)
              .map((store) => (
                <Marker
                  key={store.storeId}
                  coordinate={{
                    latitude: store.lat!,
                    longitude: store.lon!,
                  }}
                  title={store.name}
                  description={store.address ?? undefined}
                />
              ))}
          </MapView>
        ) : isLoading ? (
          <View style={styles.center}>
            <ActivityIndicator size="large" color={theme.colors.primary} />
          </View>
        ) : (
          <FlatList
            data={stores}
            keyExtractor={(s) => s.storeId}
            contentContainerStyle={styles.list}
            renderItem={({ item }) => (
              <Card style={styles.storeCard}>
                <View style={styles.storeRow}>
                  <View style={[styles.icon, { backgroundColor: theme.colors.primary + '10' }]}>
                    <MapPin size={18} color={theme.colors.primary} />
                  </View>
                  <View style={styles.storeInfo}>
                    <Text style={[typography.bodyMedium, { color: theme.colors.text }]}>
                      {item.name}
                    </Text>
                    <Text style={[typography.caption, { color: theme.colors.textSecondary }]}>
                      Store #{item.supermarketId}
                    </Text>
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
          />
        )}
      </View>
    </>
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
    gap: spacing.sm,
  },
  storeCard: {
    padding: spacing.md,
  },
  storeRow: {
    flexDirection: 'row',
    alignItems: 'center',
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
});
