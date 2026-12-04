export const MAX_UPGRADE_LEVEL = 5;

export const UPGRADE_CATEGORIES = [
  {
    key: 'engine',
    label: 'Engine',
    desc: 'Boosts Top Speed (+10 km/h) & Acceleration',
    baseCost: 300,
  },
  {
    key: 'turbo',
    label: 'Turbo',
    desc: 'Boosts Acceleration & Nitro Launch Speed',
    baseCost: 350,
  },
  {
    key: 'handling',
    label: 'Handling',
    desc: 'Sharper Steering & High-Speed Stability',
    baseCost: 260,
  },
  {
    key: 'brakes',
    label: 'Brakes',
    desc: 'Stronger Stopping Power in Heavy Traffic',
    baseCost: 220,
  },
];

export function getUpgradeCost(category, currentLevel) {
  if (currentLevel >= MAX_UPGRADE_LEVEL) return null;
  return Math.round(category.baseCost * Math.pow(1.6, currentLevel));
}

export function getEffectiveCarStats(carSpec, upgrades = {}) {
  const engine = upgrades.engine || 0;
  const turbo = upgrades.turbo || 0;
  const handling = upgrades.handling || 0;
  const brakes = upgrades.brakes || 0;

  return {
    topSpeed: carSpec.stats.topSpeed + engine * 10,
    acceleration: Math.min(100, carSpec.stats.acceleration + engine * 2 + turbo * 3),
    handling: Math.min(100, carSpec.stats.handling + handling * 4),
    braking: Math.min(100, carSpec.stats.braking + brakes * 5),
  };
}

export const PAINT_OPTIONS = [
  { label: 'Crimson', color: '#dc2626', cost: 0 },
  { label: 'Cobalt', color: '#2563eb', cost: 60 },
  { label: 'Solar', color: '#eab308', cost: 80 },
  { label: 'Emerald', color: '#10b981', cost: 80 },
  { label: 'Blaze', color: '#f97316', cost: 80 },
  { label: 'Obsidian', color: '#18181b', cost: 100 },
  { label: 'Pearl', color: '#e2e8f0', cost: 100 },
  { label: 'Violet', color: '#8b5cf6', cost: 120 },
  { label: 'Cyan', color: '#06b6d4', cost: 120 },
  { label: 'Magenta', color: '#ec4899', cost: 150 },
];

export const RIM_COLOR_OPTIONS = [
  { label: 'Silver', color: '#cbd5e1', cost: 0 },
  { label: 'Matte Black', color: '#1e293b', cost: 75 },
  { label: 'Gold', color: '#facc15', cost: 120 },
  { label: 'Ice Blue', color: '#38bdf8', cost: 120 },
  { label: 'Racing Red', color: '#ef4444', cost: 120 },
];

export const RIM_DESIGN_OPTIONS = [
  { id: 'sport5', label: '5-Spoke', cost: 0 },
  { id: 'mesh', label: 'Mesh Pro', cost: 150 },
  { id: 'deepdish', label: 'Deep Dish', cost: 200 },
];

export const WINDOW_TINT_OPTIONS = [
  { label: 'Light', value: 0.72, cost: 0 },
  { label: 'Smoked', value: 0.88, cost: 60 },
  { label: 'Dark Limo', value: 0.98, cost: 100 },
];

export const SPOILER_OPTIONS = [
  { id: 'none', label: 'None', cost: 0 },
  { id: 'ducktail', label: 'Ducktail', cost: 100 },
  { id: 'active', label: 'Active Wing', cost: 180 },
  { id: 'gt', label: 'GT Carbon', cost: 250 },
];

export const UNDERGLOW_OPTIONS = [
  { label: 'Off', color: null, cost: 0 },
  { label: 'Neon Cyan', color: '#22d3ee', cost: 180 },
  { label: 'Electric Blue', color: '#3b82f6', cost: 180 },
  { label: 'Venom Green', color: '#22c55e', cost: 180 },
  { label: 'Gold Glow', color: '#facc15', cost: 200 },
  { label: 'Hot Pink', color: '#ec4899', cost: 220 },
];
