export const MISSIONS = [
  {
    id: 'dist_2000',
    title: 'Highway Marathon',
    desc: 'Drive 2,000 meters in a single run.',
    metric: 'distanceMeters',
    target: 2000,
    unit: 'm',
    rewardCoins: 300,
    rewardXp: 100,
  },
  {
    id: 'speed_200',
    title: 'Speed Demon',
    desc: 'Reach a top speed of 200 km/h.',
    metric: 'maxSpeedKmh',
    target: 200,
    unit: 'km/h',
    rewardCoins: 250,
    rewardXp: 80,
  },
  {
    id: 'coins_100',
    title: 'Gold Rush',
    desc: 'Collect 100 coins during a single run.',
    metric: 'runCoins',
    target: 100,
    unit: 'coins',
    rewardCoins: 350,
    rewardXp: 110,
  },
  {
    id: 'survive_60',
    title: 'Iron Nerve',
    desc: 'Avoid crashing for 60 seconds.',
    metric: 'elapsedSeconds',
    target: 60,
    unit: 's',
    rewardCoins: 400,
    rewardXp: 130,
  },
  {
    id: 'nearmiss_10',
    title: 'Close Shave',
    desc: 'Perform 10 near misses in a single run.',
    metric: 'nearMisses',
    target: 10,
    unit: 'passes',
    rewardCoins: 500,
    rewardXp: 160,
  },
  {
    id: 'score_8000',
    title: 'Traffic Legend',
    desc: 'Reach 8,000 points in a single run.',
    metric: 'score',
    target: 8000,
    unit: 'pts',
    rewardCoins: 650,
    rewardXp: 200,
  },
];

export function getMissionById(missionId) {
  return MISSIONS.find((m) => m.id === missionId) || MISSIONS[0];
}

export function getFirstIncompleteMission(completedIds = []) {
  return MISSIONS.find((m) => !completedIds.includes(m.id)) || MISSIONS[0];
}
