import { Fragment, useEffect } from 'react';
import { Circle, CircleMarker, MapContainer, TileLayer, Tooltip, ZoomControl, useMap, useMapEvents } from 'react-leaflet';
import 'leaflet/dist/leaflet.css';
import type { LatLng, Zone } from '../lib/types';
import { LEVEL_STYLES } from '../lib/riskUi';

export const INDIA_CENTER: [number, number] = [20.6, 78.5];

export function BaseMap({
  center = INDIA_CENTER,
  zoom = 5,
  className = 'h-full w-full',
  children,
}: {
  center?: [number, number];
  zoom?: number;
  className?: string;
  children?: React.ReactNode;
}) {
  return (
    <MapContainer center={center} zoom={zoom} minZoom={4} className={className} scrollWheelZoom worldCopyJump zoomControl={false}>
      <ZoomControl position="bottomright" />
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> &copy; <a href="https://carto.com/attributions">CARTO</a>'
        url="https://basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}.png?key=cb1_5qwp_1_980018d2b98eb7d02d76d4e0"
        subdomains="abcd"
        maxZoom={19}
      />
      {children}
    </MapContainer>
  );
}

export function ZoneLayer({
  zones,
  selectedId,
  onSelect,
  dimIds,
}: {
  zones: Zone[];
  selectedId?: string | null;
  onSelect?: (id: string) => void;
  dimIds?: Set<string>;
}) {
  return (
    <>
      {zones.map((z) => {
        const color = LEVEL_STYLES[z.risk.level].hex;
        const selected = z.id === selectedId;
        const dim = dimIds?.has(z.id) ?? false;
        const handlers = { click: () => onSelect?.(z.id) };
        return (
          <Fragment key={z.id}>
            <Circle
              center={[z.lat, z.lng]}
              radius={z.radius}
              pathOptions={{
                color,
                weight: selected ? 3 : 1.5,
                fillColor: color,
                fillOpacity: dim ? 0.06 : selected ? 0.34 : 0.2,
                opacity: dim ? 0.35 : 1,
              }}
              eventHandlers={handlers}
            />
            <CircleMarker
              center={[z.lat, z.lng]}
              radius={7 + z.risk.score / 14}
              pathOptions={{ color: '#fff', weight: 2, fillColor: color, fillOpacity: dim ? 0.5 : 1 }}
              eventHandlers={handlers}
            >
              <Tooltip direction="top" offset={[0, -6]}>
                {z.name} · {z.risk.score}
              </Tooltip>
            </CircleMarker>
          </Fragment>
        );
      })}
    </>
  );
}

export function MapClicks({ onClick }: { onClick: (p: LatLng) => void }) {
  useMapEvents({ click: (e) => onClick({ lat: e.latlng.lat, lng: e.latlng.lng }) });
  return null;
}

export function FlyTo({ target, zoom = 11 }: { target: LatLng | null; zoom?: number }) {
  const map = useMap();
  useEffect(() => {
    if (target) map.flyTo([target.lat, target.lng], Math.max(map.getZoom(), zoom), { duration: 0.8 });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [target?.lat, target?.lng]);
  return null;
}

export function FitBounds({ points, padding = 40 }: { points: LatLng[]; padding?: number }) {
  const map = useMap();
  useEffect(() => {
    if (points.length === 0) return;
    map.fitBounds(
      points.map((p) => [p.lat, p.lng] as [number, number]),
      { padding: [padding, padding], maxZoom: 13 },
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [points.length, points[0]?.lat, points[points.length - 1]?.lat]);
  return null;
}

export function Follow({ pos, enabled }: { pos: LatLng | null; enabled: boolean }) {
  const map = useMap();
  useEffect(() => {
    if (pos && enabled) map.setView([pos.lat, pos.lng], Math.max(map.getZoom(), 12), { animate: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pos?.lat, pos?.lng, enabled]);
  return null;
}

export function InvalidateOnMount() {
  const map = useMap();
  useEffect(() => {
    const t = setTimeout(() => map.invalidateSize(), 150);
    return () => clearTimeout(t);
  }, [map]);
  return null;
}
