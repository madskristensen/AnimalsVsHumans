export const tiers = [1, 10, 20, 30, 40, 50];
const rewards = [50, 150, 250, 350, 450, 550];
const stats = {
  animal: { hp: [25, 50, 75, 100, 125, 150], damage: [10, 20, 30, 50, 70, 90], speed: [35, 45, 55, 65, 75, 85], range: 5 },
  human: { hp: [50, 65, 80, 95, 110, 125], damage: [20, 35, 45, 55, 65, 75], speed: [20, 30, 40, 50, 60, 70], range: 3 },
};

export const habitats = {
  land: {
    animals: [['Buck', '🦌'], ['Wolf', '🐺'], ['Panther', '🐈‍⬛'], ['Brown bear', '🐻'], ['Jaguar', '🐆'], ['T. rex', '🦖']],
    biomes: ['Forest', 'Plains', 'Open area', 'City'],
    gear: [null, { name: 'Running shoes', bonus: 10 }, { name: 'Scooter', speed: 50, hp: 3 },
      { name: 'Bike', speed: 65, hp: 5 }, { name: 'Truck', speed: 80, hp: 50 },
      { name: 'Tank', speed: 75, hp: 110, armor: 35, damage: 85, range: 14 }],
  },
  sky: {
    animals: [['Owl', '🦉'], ['Vulture', '🦅'], ['Hawk', '🦅'], ['Eagle', '🦅'], ['Condor', '🦅'], ['Titanis', '🐦']],
    biomes: ['Rocky ledge', 'Jet stream I', 'Jet stream II', 'Treetops'],
    gear: [null, { name: 'Lasso', range: 20 }, { name: 'Trampoline', jump: 1.65 }, { name: 'Grappling hook', range: 40 },
      { name: 'Plane', speed: 70, hp: 60, duration: 20 },
      { name: 'Bomber', speed: 80, hp: 80, armor: 20, damage: 100, range: 18, duration: 35 }],
  },
  ocean: {
    animals: [['Stingray', '🐟'], ['Barracuda', '🐟'], ['Shark', '🦈'], ['Alligator', '🐊'], ['Orca', '🐋'], ['Megalodon', '🦈']],
    biomes: ['Coral reef', 'Current I', 'Current II', 'Open sea'],
    gear: [null, { name: 'Fishing rod', range: 30, damage: 15 }, { name: 'Fishing net', range: 15, damage: 30 },
      { name: 'Canoe', speed: 40, hp: 20 }, { name: 'Boat', speed: 70, hp: 55 }, { name: 'Submarine', speed: 95, hp: 90 }],
  },
};

export const weather = [
  { name: 'Clear skies', speed: 1 }, { name: 'Windy', speed: 1.12 }, { name: 'Rainy', speed: 0.88 },
  { name: 'Cloudy', speed: 1 }, { name: 'Stormy', speed: 0.78 },
];

export const levelFor = xp => Math.max(1, Math.min(50, Math.floor(xp / 100)));
export const tierFor = level => tiers.findLastIndex(tier => tier <= level);
export const rewardFor = level => rewards[tierFor(level)];

export function character(side, habitat, level) {
  const tier = tierFor(level);
  const { hp, damage, speed, range } = stats[side];
  const [name, icon] = side === 'animal' ? habitats[habitat].animals[tier] : ['Human', '🧑'];
  return { side, name, icon, level, hp: hp[tier], damage: damage[tier], speed: speed[tier], range,
    gear: side === 'human' ? habitats[habitat].gear[tier] : null };
}

export function stage(start, round) {
  const names = Object.keys(habitats);
  const habitat = names[(names.indexOf(start) + Math.floor(round / 4)) % names.length];
  return { habitat, biome: habitats[habitat].biomes[round % 4], weather: weather[round % weather.length] };
}