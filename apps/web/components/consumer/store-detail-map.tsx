'use client';

import { useEffect, useMemo } from 'react';
import { CircleMarker, MapContainer, Marker, Popup, TileLayer, Tooltip, useMap } from 'react-leaflet';
import { divIcon, latLngBounds } from 'leaflet';
import 'leaflet/dist/leaflet.css';

const KL_CENTER: [number, number] = [3.139, 101.6869];

export type StoreDetailMapStore = {
  storeId: string;
  name: string;
  address: string | null;
  supermarketName: string;
  supermarketLogoUrl: string | null;
  lat: number;
  lon: number;
};

interface StoreDetailMapProps {
  selectedStore: StoreDetailMapStore;
  nearbyStores: StoreDetailMapStore[];
  userLocation: { latitude: number; longitude: number } | null;
}

function createStoreMarkerIcon(logoUrl: string | null, highlighted: boolean) {
  const content = logoUrl
    ? `<img src="${logoUrl}" alt="" style="width:100%;height:100%;object-fit:cover;border-radius:9999px;" />`
    : `<span style="font-size:16px;line-height:1;color:${highlighted ? '#ffffff' : '#0f172a'};">S</span>`;

  return divIcon({
    className: '',
    iconSize: [42, 42],
    iconAnchor: [21, 21],
    popupAnchor: [0, -18],
    html: `
      <div style="
        width:42px;
        height:42px;
        border-radius:9999px;
        border:2px solid ${highlighted ? '#dc2626' : '#e5e7eb'};
        background:${highlighted ? '#dc2626' : '#ffffff'};
        display:flex;
        align-items:center;
        justify-content:center;
        box-shadow:0 4px 10px rgba(15,23,42,0.22);
        overflow:hidden;
      ">
        ${content}
      </div>
    `,
  });
}

function FitToPoints({ points }: { points: [number, number][] }) {
  const map = useMap();

  useEffect(() => {
    if (points.length === 0) return;
    if (points.length === 1) {
      map.setView(points[0], 14, { animate: true });
      return;
    }

    map.fitBounds(latLngBounds(points).pad(0.22), { animate: true });
  }, [map, points]);

  return null;
}

export function StoreDetailMap({ selectedStore, nearbyStores, userLocation }: StoreDetailMapProps) {
  const points = useMemo<[number, number][]>(
    () => [
      [selectedStore.lat, selectedStore.lon],
      ...nearbyStores.map((store) => [store.lat, store.lon] as [number, number]),
      ...(userLocation ? [[userLocation.latitude, userLocation.longitude] as [number, number]] : []),
    ],
    [nearbyStores, selectedStore.lat, selectedStore.lon, userLocation],
  );

  return (
    <MapContainer
      center={KL_CENTER}
      zoom={12}
      className="relative z-0 h-[320px] w-full"
      scrollWheelZoom
    >
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
      />
      <FitToPoints points={points} />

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

      <Marker
        position={[selectedStore.lat, selectedStore.lon]}
        icon={createStoreMarkerIcon(selectedStore.supermarketLogoUrl, true)}
      >
        <Popup>
          <div className="text-sm">
            <p className="font-semibold">{selectedStore.name}</p>
            <p className="text-xs text-slate-600">{selectedStore.supermarketName}</p>
            {selectedStore.address ? (
              <p className="mt-1 text-xs text-slate-600">{selectedStore.address}</p>
            ) : null}
          </div>
        </Popup>
      </Marker>

      {nearbyStores.map((store) => (
        <Marker
          key={store.storeId}
          position={[store.lat, store.lon]}
          icon={createStoreMarkerIcon(store.supermarketLogoUrl, false)}
        >
          <Popup>
            <div className="text-sm">
              <p className="font-semibold">{store.name}</p>
              <p className="text-xs text-slate-600">{store.supermarketName}</p>
              {store.address ? <p className="mt-1 text-xs text-slate-600">{store.address}</p> : null}
            </div>
          </Popup>
        </Marker>
      ))}
    </MapContainer>
  );
}
