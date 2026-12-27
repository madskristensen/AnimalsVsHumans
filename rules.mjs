export const tiers = [1, 10, 20, 30, 40, 50];
export const maxLevel = tiers.at(-1);
const mythicCost = 1000;
const mythicColumn = 7;
const rewards = [50, 150, 250, 350, 450, 550];
const stats = {
  animal: { hp: [25, 50, 75, 100, 125, 150], damage: [10, 20, 30, 50, 70, 90], speed: [35, 45, 55, 65, 75, 85], range: 5 },
  human: { hp: [50, 65, 80, 95, 110, 125], damage: [20, 35, 45, 55, 65, 75], speed: [20, 30, 40, 50, 60, 70], range: 3 },
};

export const habitats = {
  land: {
    animals: ['Buck', 'Wolf', 'Panther', 'Brown bear', 'Jaguar', 'T. rex'],
    mythic: { name: 'Unicorn', cost: mythicCost },
    mythicGear: { name: 'Meteor hammer', icon: 'meteor', cost: mythicCost, damage: 210, range: 8, mythic: true },
    spriteRow: 0,
    biomes: ['Forest', 'Plains', 'Desert', 'City'],
    gear: [null, { name: 'Running shoes', icon: 'shoes', bonus: 10 }, { name: 'Scooter', icon: 'scooter', ride: 0, speed: 50, hp: 3 },
      { name: 'Bike', icon: 'bike', ride: 1, speed: 65, hp: 5 }, { name: 'Garbage truck', icon: 'truck', ride: 2, speed: 80, hp: 50 },
      { name: 'Tank', icon: 'tank', ride: 3, speed: 75, hp: 110, armor: 35, damage: 85, range: 14 }],
  },
  sky: {
    animals: ['Owl', 'Vulture', 'Hawk', 'Eagle', 'Condor', 'Titanis'],
    mythic: { name: 'Dragon', cost: mythicCost },
    mythicGear: { name: 'Storm blaster', icon: 'storm', cost: mythicCost, damage: 210, range: 12, mythic: true },
    spriteRow: 1,
    biomes: ['Rocky ledge', 'Cloud islands', 'Thunderheads', 'Treetops'],
    gear: [null, { name: 'Lasso', icon: 'lasso', range: 20 }, { name: 'Trampoline', icon: 'trampoline', bounce: 1.65 },
      { name: 'Grappling hook', icon: 'hook', range: 40, grapple: true },
      { name: 'Plane', icon: 'plane', ride: 0, speed: 70, hp: 60, duration: 20, flight: 36 },
      { name: 'Bomber', icon: 'bomber', ride: 1, speed: 80, hp: 80, armor: 20, damage: 100, range: 18, duration: 35, flight: 36 }],
  },
  ocean: {
    animals: ['Stingray', 'Barracuda', 'Shark', 'Alligator', 'Orca', 'Megalodon'],
    mythic: { name: 'Kraken', cost: mythicCost },
    mythicGear: { name: 'Tidal trident', icon: 'trident', cost: mythicCost, damage: 210, range: 10, mythic: true },
    spriteRow: 2,
    biomes: ['Coral reef', 'Kelp forest', 'Deep trench', 'Open sea'],
    gear: [null, { name: 'Fishing rod', icon: 'rod', range: 30, damage: 15 }, { name: 'Fishing net', icon: 'net', range: 15, damage: 30 },
      { name: 'Canoe', icon: 'canoe', ride: 0, speed: 40, hp: 20 }, { name: 'Boat', icon: 'boat', ride: 1, speed: 70, hp: 55 },
      { name: 'Submarine', icon: 'submarine', ride: 2, speed: 95, hp: 90 }],
  },
};

export const weather = [
  { name: 'Clear skies', speed: 1 }, { name: 'Windy', speed: 1.12 }, { name: 'Rainy', speed: 0.88 },
  { name: 'Cloudy', speed: 1 }, { name: 'Stormy', speed: 0.78 },
];

export const levelFor = xp => Math.max(1, Math.min(maxLevel, Math.floor(xp / 100)));
export const tierFor = level => tiers.findLastIndex(tier => tier <= level);
export const rewardFor = level => rewards[tierFor(level)];
export const coinsAfterBattle = (coins, won) => won ? coins + 15 : Math.max(0, coins - 10);
export const levelBonusCoins = (beforeXp, afterXp) =>
  Math.max(0, Math.floor(levelFor(afterXp) / 10) - Math.floor(levelFor(beforeXp) / 10)) * 50;

export function chooseMythic(wallet, habitat, side = 'animal') {
  const key = side === 'human' ? 'mythicGear' : 'mythics';
  const owned = wallet[key] ?? {};
  const state = owned[habitat];
  const cost = state ? 0 : habitats[habitat][side === 'human' ? 'mythicGear' : 'mythic'].cost;
  if (wallet.coins < cost) return null;
  return { ...wallet, coins: wallet.coins - cost, [key]: { ...owned, [habitat]: state === 'equipped' ? 'owned' : 'equipped' } };
}

export function gearUnlocks(habitat, level) {
  const currentTier = tierFor(level);
  return tiers.slice(1).map((milestone, index) => ({
    item: habitats[habitat].gear[index + 1],
    level: milestone,
    state: index < currentTier ? 'unlocked' : index === currentTier ? 'next' : 'locked',
  }));
}

export function canStrike(player, opponent, range, assisted = false) {
  return Math.abs(player.x - opponent.x) <= range * 21 + (assisted ? 28 : 0)
    && Math.abs(player.y - opponent.y) <= (assisted ? 68 : 54)
    && Math.abs(player.z - opponent.z) <= 48;
}

export const trampolineFootprint = { x: 40, y: 22 };

export function trampolineBounce(trampoline, player) {
  if (!trampoline) return 1;
  const x = (player.x - trampoline.x) / trampolineFootprint.x;
  const y = (player.y - trampoline.y) / trampolineFootprint.y;
  return x * x + y * y <= 1 ? trampoline.bounce : 1;
}

const skyObstacles = [
  { x: 390, y: 293, halfWidth: 32, halfDepth: 24, height: 48 },
  { x: 790, y: 278, halfWidth: 34, halfDepth: 24, height: 48 },
];

export function terrainHeight(obstacles, x, y) {
  return obstacles.find(rock => Math.abs(x - rock.x) < rock.halfWidth && Math.abs(y - rock.y) < rock.halfDepth)?.height ?? 0;
}

export function supportHeight(player, obstacles) {
  const altitude = player.equipped ? player.gear.flight ?? 0 : 0;
  return Math.max(terrainHeight(obstacles, player.x, player.y), altitude);
}

export function grappleTarget(player, obstacles) {
  let target;
  let reach = 185;
  for (const rock of obstacles) {
    const dx = rock.x - player.x;
    const dy = rock.y - player.y;
    if (dx * player.facing <= 0 || Math.abs(dy) > 64) continue;
    const distance = Math.hypot(dx, dy);
    if (distance <= reach) {
      target = rock;
      reach = distance;
    }
  }
  return target;
}

export function character(side, habitat, level, useMythic = false) {
  const tier = tierFor(level);
  const { hp, damage, speed, range } = stats[side];
  const { animals, gear, mythic, spriteRow } = habitats[habitat];
  const isMythic = side === 'animal' && useMythic;
  const name = side === 'animal' ? (isMythic ? mythic.name : animals[tier]) : 'Human';
  const sprite = side === 'animal' ? { column: isMythic ? mythicColumn : tier + 1, row: spriteRow } : { column: 0, row: 0 };
  return { side, name, sprite, level, hp: isMythic ? Math.max(250, hp[tier] * 4) : hp[tier], damage: isMythic ? Math.max(100, damage[tier] * 3) : damage[tier],
    speed: speed[tier] * (isMythic ? 2 : 1), range,
    gear: side === 'human' ? (useMythic ? habitats[habitat].mythicGear : gear[tier]) : null };
}

export function stage(habitat, round, level = 1) {
  const { biomes } = habitats[habitat];
  const conditions = weather[round % weather.length];
  return { habitat, biome: biomes[round % biomes.length], weather: level === maxLevel ? { ...conditions, speed: 1 } : conditions,
    obstacles: habitat === 'sky' && level >= 30 ? skyObstacles : [] };
}