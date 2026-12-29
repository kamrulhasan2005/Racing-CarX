import {
  getUpgradeCost,
  MAX_UPGRADE_LEVEL,
  UPGRADE_CATEGORIES,
} from '../upgrades/upgradeConfig';

const SAVE_KEY = 'racing_carx_save_v1';
const LEGACY_BEST_DIST_KEY = 'racing_carx_best_distance_m';
const LEGACY_COINS_KEY = 'racing_carx_total_coins';

export const DAILY_REWARD_AMOUNTS = [150, 250, 400, 600, 850, 1100, 1500];

function detectDefaultGraphicsQuality() {
  try {
    const mem = navigator.deviceMemory; // GB (Chrome/Android)
    const cores = navigator.hardwareConcurrency;
    const isMobile = /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent || '');
    if ((typeof mem === 'number' && mem <= 3) || (typeof cores === 'number' && cores <= 4)) {
      return 'low';
    }
    if (isMobile) {
      return 'medium';
    }
  } catch {
    // Fallback
  }
  return 'high';
}

export function createDefaultSave() {
  let legacyCoins = 0;
  let legacyBest = 0;
  try {
    legacyCoins = Number(localStorage.getItem(LEGACY_COINS_KEY)) || 0;
    legacyBest = Number(localStorage.getItem(LEGACY_BEST_DIST_KEY)) || 0;
  } catch {
    // Ignore storage read error
  }

  return {
    xp: 0,
    coins: Math.max(500, legacyCoins),
    totalScore: 0,
    bestDistanceMeters: legacyBest,
    totalDistanceMeters: legacyBest,
    totalRaces: 0,
    totalNearMisses: 0,
    topSpeedKmh: 0,
    selectedCarId: 'apex_gt',
    selectedEnvironmentId: 'coastal',
    selectedTimeOfDay: 'day',
    selectedWeather: 'clear',
    selectedGameMode: 'race',
    activeMissionId: 'dist_2000',
    ownedCarIds: ['apex_gt'],
    carUpgrades: {},
    carCustomizations: {},
    completedMissionIds: [],
    lastDailyRewardDate: null,
    dailyStreak: 0,
    settings: {
      graphics: detectDefaultGraphicsQuality(),
      soundEnabled: true,
      showTouchControls: true,
      steeringMode: 'tilt',
    },
  };
}

export function loadSaveData() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) {
      const initial = createDefaultSave();
      persistSaveData(initial);
      return initial;
    }
    const parsed = JSON.parse(raw);
    const defaults = createDefaultSave();
    return {
      ...defaults,
      ...parsed,
      settings: {
        ...defaults.settings,
        ...(parsed.settings || {}),
      },
    };
  } catch {
    return createDefaultSave();
  }
}

export function persistSaveData(data) {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(data));
  } catch {
    // Ignore storage quota error
  }
}

export function getLevelInfo(totalXp) {
  let level = 1;
  let remaining = Math.max(0, Math.floor(totalXp));
  let xpForNext = 200;

  while (remaining >= xpForNext) {
    remaining -= xpForNext;
    level += 1;
    xpForNext = Math.round(xpForNext * 1.35);
  }

  return {
    level,
    currentLevelXp: remaining,
    xpForNext,
    progressPct: Math.min(100, Math.round((remaining / xpForNext) * 100)),
  };
}

export function getTodayDateString() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function canClaimDailyReward(saveData) {
  return saveData.lastDailyRewardDate !== getTodayDateString();
}

export function claimDailyReward(saveData) {
  if (!canClaimDailyReward(saveData)) {
    return { saveData, claimedAmount: 0 };
  }

  const nextStreak = saveData.dailyStreak % DAILY_REWARD_AMOUNTS.length;
  const rewardCoins = DAILY_REWARD_AMOUNTS[nextStreak];

  const updated = {
    ...saveData,
    coins: saveData.coins + rewardCoins,
    xp: saveData.xp + 50,
    lastDailyRewardDate: getTodayDateString(),
    dailyStreak: nextStreak + 1,
  };
  persistSaveData(updated);
  return { saveData: updated, claimedAmount: rewardCoins };
}

export function recordRunProgress(saveData, runStats) {
  const baseXp = Math.max(
    15,
    Math.round(runStats.distanceMeters * 0.08 + runStats.nearMisses * 20)
  );
  const modeBonusCoins = runStats.modeBonusCoins || 0;
  const modeBonusXp = runStats.modeBonusXp || 0;
  const missionBonusCoins = runStats.missionBonusCoins || 0;
  const missionBonusXp = runStats.missionBonusXp || 0;
  const newlyCompletedIds = runStats.newlyCompletedMissionIds || [];

  const mergedMissions = Array.from(
    new Set([...(saveData.completedMissionIds || []), ...newlyCompletedIds])
  );

  const totalXpEarned = baseXp + modeBonusXp + missionBonusXp;

  const updated = {
    ...saveData,
    xp: saveData.xp + totalXpEarned,
    coins: saveData.coins + runStats.runCoins + modeBonusCoins + missionBonusCoins,
    totalScore: saveData.totalScore + runStats.score,
    bestDistanceMeters: Math.max(saveData.bestDistanceMeters, runStats.distanceMeters),
    totalDistanceMeters: saveData.totalDistanceMeters + runStats.distanceMeters,
    totalRaces: saveData.totalRaces + 1,
    totalNearMisses: saveData.totalNearMisses + runStats.nearMisses,
    topSpeedKmh: Math.max(saveData.topSpeedKmh, runStats.maxSpeedKmh),
    completedMissionIds: mergedMissions,
  };
  persistSaveData(updated);
  return { saveData: updated, xpEarned: totalXpEarned };
}

export function buyVehicle(saveData, carSpec) {
  if (saveData.ownedCarIds.includes(carSpec.id)) {
    return { ok: false, reason: 'Already owned', saveData };
  }
  const { level } = getLevelInfo(saveData.xp);
  if (level < carSpec.unlockLevel) {
    return { ok: false, reason: `Requires Level ${carSpec.unlockLevel}`, saveData };
  }
  if (saveData.coins < carSpec.price) {
    return { ok: false, reason: 'Not enough coins', saveData };
  }

  const updated = {
    ...saveData,
    coins: saveData.coins - carSpec.price,
    ownedCarIds: [...saveData.ownedCarIds, carSpec.id],
    selectedCarId: carSpec.id,
  };
  persistSaveData(updated);
  return { ok: true, saveData: updated };
}

export function selectVehicle(saveData, carId) {
  if (!saveData.ownedCarIds.includes(carId)) return saveData;
  const updated = {
    ...saveData,
    selectedCarId: carId,
  };
  persistSaveData(updated);
  return updated;
}

export function upgradeVehiclePart(saveData, carId, partKey) {
  if (!saveData.ownedCarIds.includes(carId)) {
    return { ok: false, reason: 'Buy this car first', saveData };
  }
  const category = UPGRADE_CATEGORIES.find((c) => c.key === partKey);
  if (!category) return { ok: false, reason: 'Invalid part', saveData };

  const currentUpgrades = saveData.carUpgrades[carId] || {};
  const currentLvl = currentUpgrades[partKey] || 0;
  if (currentLvl >= MAX_UPGRADE_LEVEL) {
    return { ok: false, reason: 'Max level reached', saveData };
  }

  const cost = getUpgradeCost(category, currentLvl);
  if (saveData.coins < cost) {
    return { ok: false, reason: `Need $${cost} coins`, saveData };
  }

  const updated = {
    ...saveData,
    coins: saveData.coins - cost,
    carUpgrades: {
      ...saveData.carUpgrades,
      [carId]: {
        ...currentUpgrades,
        [partKey]: currentLvl + 1,
      },
    },
  };
  persistSaveData(updated);
  return { ok: true, saveData: updated };
}

export function applyCarCustomization(saveData, carId, patch, cost = 0) {
  if (!saveData.ownedCarIds.includes(carId)) {
    return { ok: false, reason: 'Buy this car first', saveData };
  }
  if (saveData.coins < cost) {
    return { ok: false, reason: `Need $${cost} coins`, saveData };
  }

  const existing = saveData.carCustomizations[carId] || {};
  const updated = {
    ...saveData,
    coins: saveData.coins - cost,
    carCustomizations: {
      ...saveData.carCustomizations,
      [carId]: {
        ...existing,
        ...patch,
      },
    },
  };
  persistSaveData(updated);
  return { ok: true, saveData: updated };
}
