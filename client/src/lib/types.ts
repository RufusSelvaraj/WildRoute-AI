export type Level = 'low' | 'moderate' | 'high' | 'critical';
export type WeatherMode = 'live' | 'clear' | 'rain' | 'fog';

export interface LatLng {
  lat: number;
  lng: number;
}

export interface Factor {
  key: string;
  label: string;
  value: number;
  weight: number;
  points: number;
  detail: string;
}

export interface SpeciesShare {
  key: string;
  label: string;
  share: number;
}

export interface Risk {
  score: number;
  level: Level;
  factors: Factor[];
  topSpecies: SpeciesShare[];
  reasons: string[];
  recommendedSpeed: number;
  advice: string;
  hour: number;
  month: number;
  weather: string;
}

export interface Zone extends LatLng {
  id: string;
  name: string;
  road: string;
  region: string;
  radius: number;
  habitat: string;
  speedLimit: number;
  incidentsPerYear: number;
  peakMonths: number[];
  note: string;
  species: { key: string; label: string; weight: number }[];
  weather: string;
  risk: Risk;
}

export interface ZonesResponse {
  meta: { weatherMode: string; weatherSource: string; hour: number; hourOverridden: boolean; generatedAt: string };
  zones: Zone[];
}

export interface ZoneDetail extends Zone {
  hourly: { hour: number; score: number; level: Level }[];
  incidents: { total: number; bySpecies: { key: string; label: string; count: number }[] };
}

export interface DriverAlert extends LatLng {
  zoneId: string;
  name: string;
  road: string;
  radius: number;
  inside: boolean;
  distanceM: number;
  etaSec: number | null;
  level: Level;
  score: number;
  recommendedSpeed: number;
  overspeed: boolean;
  topSpecies: SpeciesShare[];
  reasons: string[];
  advice: string;
}

export interface NearbySighting extends LatLng {
  id: string;
  species: string;
  count: number;
  distanceM: number;
  ageMin: number;
}

export interface DriverResult {
  status: 'clear' | Level;
  level: Level;
  message: string;
  alerts: DriverAlert[];
  sightings: NearbySighting[];
  lookaheadM: number;
}

export interface RouteZone extends LatLng {
  id: string;
  name: string;
  road: string;
  region: string;
  level: Level;
  score: number;
  exposureKm: number;
  minDistanceM: number;
  recommendedSpeed: number;
  topSpecies: SpeciesShare[];
  advice: string;
}

export interface RouteResult {
  distanceKm: number;
  score: number;
  level: Level;
  summary: string;
  zones: RouteZone[];
  samples: { lat: number; lng: number; score: number }[];
  hourly: { hour: number; score: number; level: Level }[];
  safestWindow: { startHour: number; endHour: number; avgScore: number };
  riskiestWindow: { startHour: number; endHour: number; avgScore: number };
}

export interface Sighting extends LatLng {
  id: string;
  species: string;
  label: string;
  count: number;
  note: string;
  zoneId: string | null;
  at: string;
  source: string;
}

export interface Stats {
  totals: { zones: number; incidents: number; sightings48h: number; averageRisk: number; activeAlerts: number };
  levelCounts: Record<Level, number>;
  bySpecies: { key: string; label: string; count: number }[];
  byOutcome: { key: string; count: number }[];
  byMonth: { month: number; count: number }[];
  byHour: { hour: number; incidents: number; risk: number }[];
  hotspots: { id: string; name: string; region: string; road: string; score: number; level: Level; reasons: string[] }[];
  synthetic: boolean;
}

export interface Meta {
  levels: Level[];
  species: { key: string; label: string; pattern: string }[];
}
