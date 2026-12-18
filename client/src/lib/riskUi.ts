import type { Level } from './types';

export const LEVEL_ORDER: Level[] = ['low', 'moderate', 'high', 'critical'];

export const LEVEL_STYLES: Record<Level, { hex: string; label: string; badge: string; banner: string; soft: string; text: string }> = {
  low: {
    hex: '#2f9e6b',
    label: 'Low',
    badge: 'bg-emerald-100 text-emerald-800 ring-emerald-600/20',
    banner: 'bg-emerald-600',
    soft: 'bg-emerald-50',
    text: 'text-emerald-700',
  },
  moderate: {
    hex: '#d9a21b',
    label: 'Moderate',
    badge: 'bg-amber-100 text-amber-900 ring-amber-600/20',
    banner: 'bg-amber-500',
    soft: 'bg-amber-50',
    text: 'text-amber-700',
  },
  high: {
    hex: '#e8743b',
    label: 'High',
    badge: 'bg-orange-100 text-orange-900 ring-orange-600/20',
    banner: 'bg-orange-600',
    soft: 'bg-orange-50',
    text: 'text-orange-700',
  },
  critical: {
    hex: '#cf2f3a',
    label: 'Critical',
    badge: 'bg-red-100 text-red-800 ring-red-600/20',
    banner: 'bg-red-600',
    soft: 'bg-red-50',
    text: 'text-red-700',
  },
};

export const levelFor = (score: number): Level =>
  score >= 80 ? 'critical' : score >= 60 ? 'high' : score >= 35 ? 'moderate' : 'low';

export const WEATHER_LABELS: Record<string, string> = { live: 'Live', clear: 'Clear', rain: 'Rain', fog: 'Fog' };

export const OUTCOME_LABELS: Record<string, string> = {
  animal_death: 'Animal killed',
  animal_injury: 'Animal injured',
  vehicle_damage: 'Vehicle damage',
  near_miss: 'Near miss',
};

export const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
