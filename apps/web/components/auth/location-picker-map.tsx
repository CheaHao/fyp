'use client';

import { useEffect } from 'react';
import { MapContainer, Marker, TileLayer, useMap, useMapEvents } from 'react-leaflet';
import { divIcon } from 'leaflet';
import 'leaflet/dist/leaflet.css';

const KL_CENTER: [number, number] = [3.139, 101.6869];

const PIN_ICON = divIcon({
  className: '',
  iconSize: [32, 40],
  iconAnchor: [16, 40],
  html: `
    <div style="
      width:32px;
      height:40px;
      display:flex;
      align-items:flex-start;
      justify-content:center;
    ">
      <svg width="32" height="40" viewBox="0 0 32 40" xmlns="http://www.w3.org/2000/svg">
        <path d="M16 0C7.2 0 0 7.2 0 16c0 11 16 24 16 24s16-13 16-24c0-8.8-7.2-16-16-16z" fill="#0b5a5d"/>
        <circle cx="16" cy="16" r="6" fill="#ffffff"/>
      </svg>
    </div>
  `,
});

interface LocationPickerMapProps {
  position: [number, number] | null;
  onPositionChange: (position: [number, number]) => void;
}

function ClickHandler({ onClick }: { onClick: (lat: number, lng: number) => void }) {
  useMapEvents({
    click(event) {
      onClick(event.latlng.lat, event.latlng.lng);
    },
  });
  return null;
}

function Recenter({ position }: { position: [number, number] | null }) {
  const map = useMap();

  useEffect(() => {
    if (position) {
      map.setView(position, Math.max(map.getZoom(), 14), { animate: true });
    }
  }, [position, map]);

  return null;
}

export function LocationPickerMap({ position, onPositionChange }: LocationPickerMapProps) {
  return (
    <MapContainer
      center={position ?? KL_CENTER}
      zoom={position ? 14 : 11}
      className="relative z-0 h-64 w-full overflow-hidden rounded-xl border border-slate-200"
    >
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
      />
      <ClickHandler onClick={(lat, lng) => onPositionChange([lat, lng])} />
      <Recenter position={position} />
      {position ? (
        <Marker
          position={position}
          icon={PIN_ICON}
          draggable
          eventHandlers={{
            dragend(event) {
              const marker = event.target as { getLatLng(): { lat: number; lng: number } };
              const { lat, lng } = marker.getLatLng();
              onPositionChange([lat, lng]);
            },
          }}
        />
      ) : null}
    </MapContainer>
  );
}
