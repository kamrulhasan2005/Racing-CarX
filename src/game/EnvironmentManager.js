export const ENVIRONMENTS = [
  {
    id: 'coastal',
    name: 'Coastal Highway',
    subtitle: 'Winding Cliffs, Lighthouse, Tunnel & Ocean',
    icon: '🌴',
  },
  {
    id: 'city',
    name: 'City Circuit',
    subtitle: 'Urban Hairpins, Skyscrapers & Underpass',
    icon: '🏙️',
  },
  {
    id: 'mountain',
    name: 'Mountain Track',
    subtitle: 'Alpine Switchbacks, Climbs & Rock Tunnels',
    icon: '⛰️',
  },
  {
    id: 'countryside',
    name: 'Countryside Track',
    subtitle: 'Rolling Hills, S-Curves & River Bridge',
    icon: '🌾',
  },
  {
    id: 'circuit',
    name: 'Pro GP Circuit',
    subtitle: 'Banked Parabolas, Curbs & Grandstands',
    icon: '🏎️',
  },
  {
    id: 'bridge',
    name: 'Suspension Bridge',
    subtitle: 'Steel Towers, Cables & Harbor Curves',
    icon: '🌉',
  },
];

export const TIME_VARIATIONS = [
  { id: 'day', label: 'Day', icon: '☀️' },
  { id: 'evening', label: 'Evening', icon: '🌅' },
];

export function getEnvironmentById(envId) {
  return ENVIRONMENTS.find((e) => e.id === envId) || ENVIRONMENTS[0];
}

const ATMOSPHERE_PRESETS = {
  city: {
    day: { sky: '#7dd3fc', fog: '#bae6fd', ambient: '#e2e8f0', ambientInt: 0.65, hemiSky: '#bae6fd', hemiGround: '#334155', sunColor: '#fff7ed', sunInt: 2.3, lampGlow: '#fef08a' },
    evening: { sky: '#1e1b4b', fog: '#4c1d95', ambient: '#94a3b8', ambientInt: 0.45, hemiSky: '#fb923c', hemiGround: '#0f172a', sunColor: '#fb923c', sunInt: 1.35, lampGlow: '#fde047' },
  },
  countryside: {
    day: { sky: '#86efac', fog: '#dcfce7', ambient: '#e2e8f0', ambientInt: 0.7, hemiSky: '#bae6fd', hemiGround: '#1e3a1e', sunColor: '#fef9c3', sunInt: 2.4, lampGlow: '#fef08a' },
    evening: { sky: '#431407', fog: '#9a3412', ambient: '#cbd5e1', ambientInt: 0.42, hemiSky: '#fdba74', hemiGround: '#1a2e1a', sunColor: '#f97316', sunInt: 1.4, lampGlow: '#fde047' },
  },
  bridge: {
    day: { sky: '#60a5fa', fog: '#bfdbfe', ambient: '#e2e8f0', ambientInt: 0.68, hemiSky: '#93c5fd', hemiGround: '#1e3a8a', sunColor: '#fffbeb', sunInt: 2.5, lampGlow: '#fef08a' },
    evening: { sky: '#312e81', fog: '#c2410c', ambient: '#cbd5e1', ambientInt: 0.46, hemiSky: '#fb7185', hemiGround: '#0f172a', sunColor: '#fb923c', sunInt: 1.5, lampGlow: '#fde047' },
  },
  coastal: {
    day: { sky: '#38bdf8', fog: '#e0f2fe', ambient: '#f1f5f9', ambientInt: 0.72, hemiSky: '#7dd3fc', hemiGround: '#0369a1', sunColor: '#fffbeb', sunInt: 2.55, lampGlow: '#fef08a' },
    evening: { sky: '#4c0519', fog: '#be123c', ambient: '#cbd5e1', ambientInt: 0.44, hemiSky: '#fda4af', hemiGround: '#0c4a6e', sunColor: '#fb7185', sunInt: 1.45, lampGlow: '#fde047' },
  },
  mountain: {
    day: { sky: '#93c5fd', fog: '#dbeafe', ambient: '#e2e8f0', ambientInt: 0.66, hemiSky: '#bfdbfe', hemiGround: '#334155', sunColor: '#fff7ed', sunInt: 2.35, lampGlow: '#fef08a' },
    evening: { sky: '#0f172a', fog: '#334155', ambient: '#94a3b8', ambientInt: 0.38, hemiSky: '#f59e0b', hemiGround: '#020617', sunColor: '#f59e0b', sunInt: 1.25, lampGlow: '#fde047' },
  },
  circuit: {
    day: { sky: '#60a5fa', fog: '#dbeafe', ambient: '#e2e8f0', ambientInt: 0.68, hemiSky: '#93c5fd', hemiGround: '#1e293b', sunColor: '#fffbeb', sunInt: 2.45, lampGlow: '#fef08a' },
    evening: { sky: '#090d1f', fog: '#312e81', ambient: '#cbd5e1', ambientInt: 0.45, hemiSky: '#38bdf8', hemiGround: '#0f172a', sunColor: '#f472b6', sunInt: 1.4, lampGlow: '#fde047' },
  },
};

export function getAtmosphereConfig(envId = 'city', timeOfDay = 'day') {
  const envSet = ATMOSPHERE_PRESETS[envId] || ATMOSPHERE_PRESETS.city;
  return envSet[timeOfDay] || envSet.day;
}
