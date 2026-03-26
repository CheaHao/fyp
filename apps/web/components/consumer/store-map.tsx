'use client';

import { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import type { Store } from '@/types';

interface StoreMapProps {
  stores: Store[];
  selectedStoreId?: string;
  onMarkerClick?: (storeId: string) => void;
  center?: [number, number];
  zoom?: number;
  className?: string;
}

const DEFAULT_CENTER: [number, number] = [3.139, 101.6869]; // KL
const DEFAULT_ZOOM = 11;

export function StoreMap({
  stores,
  selectedStoreId,
  onMarkerClick,
  center = DEFAULT_CENTER,
  zoom = DEFAULT_ZOOM,
  className = 'h-100 w-full rounded-lg',
}: StoreMapProps) {
  const mapRef = useRef<L.Map | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const markersRef = useRef<L.Marker[]>([]);

  // Initialize map
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    mapRef.current = L.map(containerRef.current).setView(center, zoom);

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
      maxZoom: 19,
    }).addTo(mapRef.current);

    return () => {
      mapRef.current?.remove();
      mapRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Update markers when stores change
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    // Clear existing markers
    markersRef.current.forEach((m) => m.remove());
    markersRef.current = [];

    const storesWithCoords = stores.filter((s) => s.lat != null && s.lon != null);

    storesWithCoords.forEach((store) => {
      const isSelected = store.storeId === selectedStoreId;
      const icon = L.divIcon({
        className: 'custom-marker',
        html: `<div style="
          width: ${isSelected ? '16px' : '12px'};
          height: ${isSelected ? '16px' : '12px'};
          border-radius: 50%;
          background: ${isSelected ? 'hsl(var(--primary))' : '#3b82f6'};
          border: 2px solid white;
          box-shadow: 0 2px 4px rgba(0,0,0,0.3);
        "></div>`,
        iconSize: [isSelected ? 16 : 12, isSelected ? 16 : 12],
        iconAnchor: [isSelected ? 8 : 6, isSelected ? 8 : 6],
      });

      const marker = L.marker([store.lat!, store.lon!], { icon })
        .addTo(map)
        .bindPopup(
          `<div>
            <strong>${store.name}</strong>
            ${store.address ? `<br/><span style="font-size:12px;color:#666">${store.address}</span>` : ''}
          </div>`,
        );

      if (onMarkerClick) {
        marker.on('click', () => onMarkerClick(store.storeId));
      }

      markersRef.current.push(marker);
    });

    // Fit bounds if we have stores
    if (storesWithCoords.length > 0) {
      const bounds = L.latLngBounds(
        storesWithCoords.map((s) => [s.lat!, s.lon!] as [number, number]),
      );
      map.fitBounds(bounds, { padding: [40, 40], maxZoom: 14 });
    }
  }, [stores, selectedStoreId, onMarkerClick]);

  return <div ref={containerRef} className={className} />;
}
