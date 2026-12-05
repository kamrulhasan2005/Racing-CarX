export const GAME_MODES = [
  {
    id: 'race',
    name: 'Championship Race',
    shortName: 'Race',
    icon: '🏁',
    desc: 'Race 7 AI rivals to the 3.00 km finish line!',
    targetDistanceMeters: 3000,
    rewardCoins: 800,
    rewardXp: 250,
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
