'use client';

import { useMemo } from 'react';
import {
  CircleMarker,
  MapContainer,
  Popup,
  TileLayer,
  Tooltip,
  useMap,
} from 'react-leaflet';
import 'leaflet/dist/leaflet.css';

type StoreMarker = {
  storeId: string;
  name: string;
  address: string | null;
  supermarketName: string;
  lat: number;
  lon: number;
};

interface SupermarketMapProps {
  stores: StoreMarker[];
  userLocation: { latitude: number; longitude: number } | null;
}

function RecenterMap({
  center,
}: {
  center: [number, number];
}) {
  const map = useMap();
  map.setView(center, map.getZoom(), { animate: true });
  return null;
}

export function SupermarketMap({ stores, userLocation }: SupermarketMapProps) {
  const center = useMemo<[number, number]>(() => {
    if (userLocation) return [userLocation.latitude, userLocation.longitude];
    if (stores.length > 0) {
      return [stores[0].lat, stores[0].lon];
    }
    return [3.139, 101.6869];
  }, [stores, userLocation]);

  return (
    <MapContainer
      center={center}
      zoom={userLocation ? 11 : 10}
      className="h-[430px] w-full rounded-2xl"
      scrollWheelZoom
    >
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
      />
      <RecenterMap center={center} />

      {userLocation ? (
        <CircleMarker
          center={[userLocation.latitude, userLocation.longitude]}
          radius={8}
          pathOptions={{ color: '#0b5a5d', fillColor: '#0b5a5d', fillOpacity: 0.9, weight: 2 }}
        >
          <Tooltip direction="top" offset={[0, -6]} opacity={1} permanent={false}>
            Your location
          </Tooltip>
        </CircleMarker>
      ) : null}

      {stores.map((store) => (
        <CircleMarker
          key={store.storeId}
          center={[store.lat, store.lon]}
          radius={7}
          pathOptions={{ color: '#16a34a', fillColor: '#16a34a', fillOpacity: 0.82, weight: 1 }}
        >
          <Popup>
            <div className="text-sm">
              <p className="font-semibold">{store.name}</p>
              <p className="text-xs text-slate-600">{store.supermarketName}</p>
              {store.address ? <p className="mt-1 text-xs text-slate-600">{store.address}</p> : null}
            </div>
          </Popup>
        </CircleMarker>
      ))}
    </MapContainer>
  );
}
