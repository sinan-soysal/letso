'use client';

import { useEffect } from 'react';
import {
  MapContainer,
  TileLayer,
  Marker,
  Circle,
  useMapEvents,
  useMap,
} from 'react-leaflet';
import L, { type LatLng, type LeafletMouseEvent } from 'leaflet';
import { type AddressInput } from '@/components/address/address-form';

delete (L.Icon.Default.prototype as unknown as Record<string, unknown>)._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png',
  iconUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png',
  shadowUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
});

const UK_CENTER: [number, number] = [54.0, -2.0];
const DEFAULT_ZOOM = 15;
const APPROXIMATE_ZOOM = 12;

interface AddressMapProps {
  address: AddressInput;
  onPinChange?: (lat: number, lng: number) => void;
  className?: string;
  approximate?: boolean;
}

function ClickMarker({
  position,
  onPinChange,
}: {
  position: [number, number];
  onPinChange: (lat: number, lng: number) => void;
}) {
  useMapEvents({
    click(e: LeafletMouseEvent) {
      onPinChange(e.latlng.lat, e.latlng.lng);
    },
  });

  return <Marker position={position} />;
}

function MapCenterUpdater({ center }: { center: [number, number] }) {
  const map = useMap();
  useEffect(() => {
    map.setView(center, Math.max(map.getZoom(), DEFAULT_ZOOM));
  }, [center, map]);
  return null;
}

export function AddressMap({
  address,
  onPinChange,
  className = '',
  approximate = false,
}: AddressMapProps) {
  const hasLatLng = typeof address.lat === 'number' && typeof address.lng === 'number';
  const center: [number, number] = hasLatLng ? [address.lat!, address.lng!] : UK_CENTER;
  const markerPos: [number, number] = hasLatLng ? [address.lat!, address.lng!] : UK_CENTER;
  const zoom = approximate ? APPROXIMATE_ZOOM : DEFAULT_ZOOM;

  useEffect(() => {
    // @ts-expect-error -- leaflet CSS import is handled by bundler
    import('leaflet/dist/leaflet.css').catch(() => {});
  }, []);

  return (
    <div className={`h-64 w-full overflow-hidden rounded-lg border border-gray-300 ${className}`}>
      <MapContainer
        center={center}
        zoom={zoom}
        className="h-full w-full"
        zoomControl={true}
      >
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        <MapCenterUpdater center={center} />
        {onPinChange ? (
          <ClickMarker position={markerPos} onPinChange={onPinChange} />
        ) : approximate ? (
          <Circle
            center={markerPos}
            radius={500}
            pathOptions={{
              color: '#3b82f6',
              fillColor: '#3b82f6',
              fillOpacity: 0.15,
              weight: 2,
            }}
          />
        ) : (
          <Marker position={markerPos} />
        )}
      </MapContainer>
    </div>
  );
}
