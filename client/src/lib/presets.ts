import type { LatLng } from './types';

export interface RoutePreset {
  id: string;
  label: string;
  from: LatLng & { name: string };
  to: LatLng & { name: string };
}

// Real towns; the road geometry comes from the OSRM routing service at run time.
export const ROUTE_PRESETS: RoutePreset[] = [
  {
    id: 'gudalur-mysuru',
    label: 'Gudalur to Mysuru (Mudumalai, Bandipur)',
    from: { name: 'Gudalur', lat: 11.502, lng: 76.493 },
    to: { name: 'Mysuru', lat: 12.2958, lng: 76.6394 },
  },
  {
    id: 'coimbatore-valparai',
    label: 'Coimbatore to Valparai (Anamalai ghat)',
    from: { name: 'Coimbatore', lat: 11.0168, lng: 76.9558 },
    to: { name: 'Valparai', lat: 10.3269, lng: 76.9553 },
  },
  {
    id: 'mettupalayam-coonoor',
    label: 'Mettupalayam to Coonoor (Kallar ghat)',
    from: { name: 'Mettupalayam', lat: 11.2993, lng: 76.9366 },
    to: { name: 'Coonoor', lat: 11.353, lng: 76.7959 },
  },
  {
    id: 'dehradun-haridwar',
    label: 'Dehradun to Haridwar (Rajaji)',
    from: { name: 'Dehradun', lat: 30.3165, lng: 78.0322 },
    to: { name: 'Haridwar', lat: 29.9457, lng: 78.1642 },
  },
  {
    id: 'guwahati-kaziranga',
    label: 'Guwahati to Kaziranga (NH 37)',
    from: { name: 'Guwahati', lat: 26.1445, lng: 91.7362 },
    to: { name: 'Kohora', lat: 26.575, lng: 93.171 },
  },
  {
    id: 'nagpur-seoni',
    label: 'Nagpur to Seoni (Pench, NH 44)',
    from: { name: 'Nagpur', lat: 21.1458, lng: 79.0882 },
    to: { name: 'Seoni', lat: 22.0861, lng: 79.5408 },
  },
];
