'use client';

import { useEffect } from 'react';
import {
  CircleMarker,
  MapContainer,
  Marker,
  Popup,
  TileLayer,
  Tooltip,
  useMap,
} from 'react-leaflet';
import { divIcon } from 'leaflet';
import 'leaflet/dist/leaflet.css';

const KL_CENTER: [number, number] = [3.139, 101.6869];

type MapStore = {
  storeId: string;
  name: string;
  address: string | null;
  supermarketName: string;
  supermarketLogoUrl: string | null;
  lat: number;
  lon: number;
};

interface StoreLocatorMapProps {
  stores: MapStore[];
  userLocation: { latitude: number; longitude: number } | null;
}

function createStoreMarkerIcon(logoUrl: string | null) {
  const content = logoUrl
    ? `<img src="${logoUrl}" alt="" style="width:100%;height:100%;object-fit:cover;border-radius:9999px;" />`
    : '<span style="font-size:18px;line-height:1;color:#0f172a;">S</span>';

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
        border:2px solid #e5e7eb;
        background:#ffffff;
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

function RecenterMap({
  center,
  zoom,
}: {
  center: [number, number];
  zoom: number;
}) {
  const map = useMap();

  useEffect(() => {
    map.setView(center, zoom, { animate: true });
  }, [center, map, zoom]);

  return null;
}

export function StoreLocatorMap({ stores, userLocation }: StoreLocatorMapProps) {
  const center: [number, number] = userLocation
    ? [userLocation.latitude, userLocation.longitude]
    : KL_CENTER;
  const zoom = userLocation ? 12 : 10;

  return (
    <MapContainer
      center={KL_CENTER}
      zoom={10}
      className="relative z-0 h-full w-full rounded-3xl border-4 border-white"
    >
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
      />
      <RecenterMap center={center} zoom={zoom} />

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
        <Marker
          key={store.storeId}
          position={[store.lat, store.lon]}
          icon={createStoreMarkerIcon(store.supermarketLogoUrl)}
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
