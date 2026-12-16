export const GAME_MODES = [
  {
    id: 'race',
    name: 'Circuit Championship',
    shortName: 'Race',
    icon: '🏁',
    desc: '6-car multi-lap circuit race against 5 AI rivals!',
    targetLaps: 2,
    targetDistanceMeters: 3400,
    rewardCoins: 850,
    rewardXp: 260,
  },
  {
    id: 'endless',
    name: 'Endless Traffic',
    shortName: 'Endless',
    icon: '🛣️',
    desc: 'Drive as far as possible without crashing.',
  },
  {
    id: 'timetrial',
    name: 'Time Trial',
    shortName: 'Time Trial',
    icon: '⏱️',
    desc: 'Reach 2.50 km before 75s runs out!',
    targetDistanceMeters: 2500,
    timeLimitSec: 75,
    rewardCoins: 500,
    rewardXp: 150,
  },
  {
    id: 'mission',
    name: 'Mission Mode',
    shortName: 'Missions',
    icon: '🎯',
    desc: 'Complete your active driving objective.',
  },
  {
    id: 'freedrive',
    name: 'Free Drive',
    shortName: 'Free Drive',
    icon: '🌴',
    desc: 'Explore freely with forgiving traffic bumps.',
  },
  {
    id: 'challenge',
    name: 'Traffic Challenge',
    shortName: 'Challenge',
    icon: '🔥',
    desc: 'Score 5,000 points weaving through traffic!',
    targetScore: 5000,
    rewardCoins: 450,
    rewardXp: 140,
  },
];

export function getGameModeById(modeId) {
  return GAME_MODES.find((m) => m.id === modeId) || GAME_MODES[0];
}
