// Seed wildlife-crossing zones.
//
// IMPORTANT: coordinates are approximate and the incident figures are ILLUSTRATIVE demo
// values, not official statistics. Replace this file (or the Mongo "zones" collection)
// with data from your forest department / NHAI / Wildlife Institute of India sources.
//
// Z(id, name, road, region, lat, lng, radiusM, habitat, speedLimit, traffic(0-1),
//   habitatProximity(0-1), incidentsPerYear, peakMonths[], species[[key, weight], ...], note)
const Z = (
  id,
  name,
  road,
  region,
  lat,
  lng,
  radius,
  habitat,
  speedLimit,
  traffic,
  habitatProximity,
  incidentsPerYear,
  peakMonths,
  species,
  note = '',
) => {
  const total = species.reduce((s, [, w]) => s + w, 0);
  return {
    id,
    name,
    road,
    region,
    lat,
    lng,
    radius,
    habitat,
    speedLimit,
    traffic,
    habitatProximity,
    incidentsPerYear,
    peakMonths,
    species: species.map(([key, w]) => ({ key, weight: w / total })),
    note,
  };
};

export const ZONES = [
  Z('mudumalai-theppakadu', 'Mudumalai - Theppakadu corridor', 'NH 181', 'Tamil Nadu', 11.57, 76.53, 3500, 'forest', 40, 0.7, 0.9, 46, [2, 3, 4, 5, 10, 11],
    [['elephant', 45], ['gaur', 20], ['deer', 20], ['wild_boar', 10], ['tiger', 5]], 'Tiger reserve road with frequent elephant movement.'),
  Z('bandipur-moolehole', 'Bandipur - Moolehole stretch', 'NH 766', 'Karnataka', 11.72, 76.63, 4000, 'forest', 40, 0.85, 0.9, 52, [2, 3, 4, 5, 11, 12],
    [['elephant', 35], ['deer', 30], ['gaur', 15], ['wild_boar', 15], ['tiger', 5]], 'Busy inter-state highway through the reserve.'),
  Z('dimbam-bannari', 'Dimbam ghat - Bannari', 'NH 948', 'Tamil Nadu', 11.56, 77.17, 3500, 'forest', 40, 0.6, 0.85, 31, [3, 4, 5, 6, 11],
    [['elephant', 40], ['deer', 25], ['gaur', 15], ['leopard', 10], ['wild_boar', 10]], 'Hairpin ghat section with poor sight lines.'),
  Z('anaikatti-thadagam', 'Anaikatti - Thadagam foothills', 'Anaikatti Rd', 'Tamil Nadu', 11.1, 76.78, 3000, 'forest', 40, 0.45, 0.85, 24, [3, 4, 5, 6, 7, 10, 11],
    [['elephant', 60], ['deer', 20], ['wild_boar', 20]], 'Elephants move between forest patches and farmland at dusk.'),
  Z('kallar-burliyar', 'Kallar - Burliyar ghat road', 'NH 181 (Coonoor)', 'Tamil Nadu', 11.33, 76.88, 3000, 'forest', 30, 0.8, 0.8, 17, [3, 4, 5, 6, 10],
    [['elephant', 45], ['gaur', 20], ['deer', 15], ['wild_boar', 20]], 'Nilgiri ghat road with seasonal elephant crossings.'),
  Z('valparai-aliyar', 'Aliyar - Valparai ghat road', 'Pollachi-Valparai Rd', 'Tamil Nadu', 10.43, 76.97, 4000, 'forest', 30, 0.5, 0.9, 28, [1, 2, 3, 4, 5, 9, 10],
    [['elephant', 30], ['gaur', 25], ['deer', 15], ['leopard', 10], ['sambar', 10], ['wild_boar', 10]], 'Tiger reserve ghat road with 40 hairpin bends.'),
  Z('periyar-kumily', 'Kumily - Thekkady approach', 'NH 183 / SH 19', 'Kerala', 9.58, 77.17, 2500, 'forest', 30, 0.75, 0.8, 18, [1, 2, 3, 4, 10, 11],
    [['elephant', 40], ['gaur', 20], ['sambar', 20], ['wild_boar', 20]], 'Tourist traffic into Periyar Tiger Reserve.'),
  Z('wayanad-muthanga', 'Muthanga - Sulthan Bathery', 'NH 766', 'Kerala', 11.66, 76.37, 3000, 'forest', 40, 0.8, 0.85, 35, [2, 3, 4, 5, 10, 11],
    [['elephant', 40], ['deer', 30], ['gaur', 10], ['wild_boar', 15], ['tiger', 5]], 'Wayanad wildlife sanctuary boundary road.'),
  Z('nagarhole-kutta', 'Nagarhole - Kutta road', 'SH 90', 'Karnataka', 12.03, 76.15, 3500, 'forest', 40, 0.5, 0.9, 20, [2, 3, 4, 5, 11],
    [['elephant', 35], ['deer', 25], ['gaur', 20], ['wild_boar', 15], ['leopard', 5]], 'Dense forest road bordering a tiger reserve.'),
  Z('kaziranga-nh37', 'Kaziranga NH 37 animal corridor', 'NH 37', 'Assam', 26.575, 93.2, 5000, 'grassland', 40, 0.85, 0.95, 60, [6, 7, 8, 9],
    [['rhino', 30], ['elephant', 15], ['deer', 35], ['wild_boar', 18], ['tiger', 2]], 'During floods animals cross the highway to reach the Karbi Anglong hills.'),
  Z('corbett-dhikuli', 'Corbett - Dhikuli road', 'Ramnagar-Kaladhungi Rd', 'Uttarakhand', 29.48, 79.13, 3500, 'forest', 40, 0.6, 0.85, 22, [3, 4, 5, 6, 11],
    [['elephant', 30], ['deer', 35], ['wild_boar', 15], ['tiger', 10], ['leopard', 10]], 'Tourist and local traffic through the tiger reserve fringe.'),
  Z('rajaji-nh334', 'Rajaji - Haridwar-Dehradun highway', 'NH 334', 'Uttarakhand', 30.0, 78.14, 4000, 'forest', 40, 0.95, 0.75, 40, [4, 5, 6, 10, 11],
    [['elephant', 45], ['deer', 30], ['wild_boar', 20], ['leopard', 5]], 'Very high traffic across a major elephant corridor.'),
  Z('pench-nh44', 'Pench - Khawasa (NH 44)', 'NH 44', 'Madhya Pradesh', 21.66, 79.32, 4000, 'forest', 50, 0.95, 0.7, 33, [3, 4, 5, 6, 11, 12],
    [['deer', 40], ['wild_boar', 20], ['tiger', 10], ['leopard', 10], ['sloth_bear', 10], ['gaur', 10]], 'Heavy truck traffic through a tiger corridor.'),
  Z('tadoba-moharli', 'Tadoba - Moharli approach', 'Moharli Rd', 'Maharashtra', 20.23, 79.33, 3000, 'forest', 40, 0.4, 0.8, 14, [3, 4, 5, 6],
    [['deer', 35], ['gaur', 20], ['wild_boar', 15], ['tiger', 10], ['leopard', 10], ['sloth_bear', 10]], 'Safari and village traffic near the core zone.'),
  Z('kanha-mukki', 'Kanha - Mukki forest road', 'Mukki Rd', 'Madhya Pradesh', 22.27, 80.6, 3000, 'forest', 30, 0.35, 0.85, 12, [3, 4, 5, 6],
    [['deer', 40], ['wild_boar', 25], ['gaur', 20], ['sloth_bear', 10], ['tiger', 5]], 'Low traffic, but animals use the road at night.'),
  Z('dudhwa-palia', 'Dudhwa - Palia road', 'Dudhwa-Palia Rd', 'Uttar Pradesh', 28.49, 80.65, 3500, 'grassland', 40, 0.5, 0.8, 15, [2, 3, 4, 11, 12],
    [['deer', 45], ['wild_boar', 20], ['elephant', 10], ['leopard', 5], ['tiger', 5], ['rhino', 5]], 'Terai grassland corridor.'),
  Z('sgnp-borivali', 'Sanjay Gandhi NP - Borivali edge', 'Western Express Hwy', 'Maharashtra', 19.22, 72.915, 2000, 'forest', 60, 1.0, 0.6, 11, [6, 7, 8, 9, 10],
    [['leopard', 35], ['deer', 30], ['wild_boar', 35]], 'Urban national park with leopards at the highway edge.'),
];
