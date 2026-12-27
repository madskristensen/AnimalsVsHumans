import { test } from 'node:test';
import assert from 'node:assert/strict';
import { canStrike, character, chooseMythic, coinsAfterBattle, gearUnlocks, grappleTarget, levelBonusCoins, levelFor, rewardFor, stage, supportHeight, terrainHeight, tierFor,
  trampolineBounce } from './rules.mjs';

test('wins add 15 coins and losses remove up to 10 without a negative balance', () => {
  assert.equal(coinsAfterBattle(0, true), 15);
  assert.equal(coinsAfterBattle(150, false), 140);
  assert.equal(coinsAfterBattle(10, false), 0);
  assert.equal(coinsAfterBattle(5, false), 0);
  assert.equal(coinsAfterBattle(0, false), 0);
});

test('level bonuses award 50 coins for each newly reached tenth level', () => {
  for (const xp of [1000, 2000, 3000, 4000, 5000]) {
    assert.equal(levelBonusCoins(xp - 1, xp), 50);
    assert.equal(levelBonusCoins(xp, xp + 100), 0);
  }
  assert.equal(levelBonusCoins(950, 3050), 150);
  assert.equal(levelBonusCoins(5000, 12000), 0);
  assert.equal(levelBonusCoins(1000, 999), 0);
});

test('mythics charge exactly once and can be switched on and off without spending coins', () => {
  for (const habitat of ['land', 'sky', 'ocean']) {
    assert.equal(chooseMythic({ coins: 999, mythics: {} }, habitat), null);
    assert.equal(chooseMythic({ coins: 1000, mythics: {} }, habitat).coins, 0);
  }
  const bought = chooseMythic({ coins: 1000, mythics: {} }, 'sky');
  assert.deepEqual(bought, { coins: 0, mythics: { sky: 'equipped' } });
  assert.equal(chooseMythic(bought, 'ocean'), null);
  const regular = chooseMythic(bought, 'sky');
  assert.deepEqual(regular, { coins: 0, mythics: { sky: 'owned' } });
  assert.deepEqual(chooseMythic(regular, 'sky'), bought);
  assert.deepEqual(chooseMythic({ ...regular, coins: 1010 }, 'ocean'), { coins: 10, mythics: { sky: 'owned', ocean: 'equipped' } });
});

test('mythics gain powerful stats at every level without changing regular fighters', () => {
  for (const [habitat, name] of Object.entries({ land: 'Unicorn', sky: 'Dragon', ocean: 'Kraken' })) {
    for (const level of [1, 10, 20, 30, 40, 50]) {
      const { name: regularName, sprite: regularSprite, hp, damage, speed, ...regularStats } = character('animal', habitat, level);
      const { name: mythicName, sprite: mythicSprite, hp: mythicHp, damage: mythicDamage, speed: mythicSpeed, ...mythicStats } = character('animal', habitat, level, true);
      assert.equal(mythicName, name);
      assert.notEqual(mythicName, regularName);
      assert.notEqual(mythicSprite.column, regularSprite.column);
      assert.equal(mythicSprite.row, regularSprite.row);
      assert.equal(mythicHp, Math.max(250, hp * 4));
      assert.equal(mythicDamage, Math.max(100, damage * 3));
      assert.equal(mythicSpeed, speed * 2);
      assert.deepEqual(mythicStats, regularStats);
    }
  }
});

test('Human mythic items are purchased and selected separately from Animal creatures', () => {
  for (const [habitat, name] of Object.entries({ land: 'Meteor hammer', sky: 'Storm blaster', ocean: 'Tidal trident' })) {
    const wallet = { coins: 999, mythics: { [habitat]: 'equipped' } };
    assert.equal(chooseMythic(wallet, habitat, 'human'), null);
    const bought = chooseMythic({ ...wallet, coins: 1000 }, habitat, 'human');
    assert.equal(bought.coins, 0);
    assert.equal(bought.mythics[habitat], 'equipped');
    assert.equal(bought.mythicGear[habitat], 'equipped');
    const regular = chooseMythic(bought, habitat, 'human');
    assert.equal(regular.mythicGear[habitat], 'owned');
    assert.deepEqual(chooseMythic(regular, habitat, 'human'), bought);
    for (const level of [1, 10, 50]) {
      const human = character('human', habitat, level);
      const equipped = character('human', habitat, level, true);
      assert.equal(equipped.gear.name, name);
      assert.equal(equipped.gear.damage, 210);
      assert.ok(equipped.gear.range > human.range);
      assert.equal(equipped.hp, human.hp);
      assert.equal(equipped.damage, human.damage);
      assert.notEqual(human.gear, equipped.gear);
    }
  }
});

test('level-50 battles keep the same arena difficulty even as the scenery cycles', () => {
  assert.notEqual(stage('sky', 1, 49).weather.speed, 1);
  for (const habitat of ['land', 'sky', 'ocean']) {
    const finale = stage(habitat, 0, 50);
    for (const round of [1, 2, 3, 4, 100_004]) {
      const endless = stage(habitat, round, 50);
      assert.notEqual(endless.weather.name, finale.weather.name);
      assert.equal(endless.weather.speed, finale.weather.speed);
      assert.deepEqual(endless.obstacles, finale.obstacles);
    }
  }
});

test('player melee reaches a nearby animal without extending rival attacks or hitting distant targets', () => {
  const human = { x: 0, y: 293, z: 0 };
  const range = character('human', 'sky', 1).range;
  const owl = { x: 90, y: 293, z: 0 };
  assert.equal(canStrike(human, owl, range, true), true);
  assert.equal(canStrike(human, owl, range), false);
  assert.equal(canStrike(human, { ...owl, x: 130 }, range, true), false);
  assert.equal(canStrike(human, { ...owl, z: 60 }, range, true), false);
});

test('the trampoline boosts a jump only within the placed mat', () => {
  const { bounce } = character('human', 'sky', 20).gear;
  const trampoline = { x: 400, y: 280, bounce };
  assert.equal(trampolineBounce(null, trampoline), 1);
  assert.ok(trampolineBounce(trampoline, { x: 425, y: 290 }) > 1);
  assert.equal(trampolineBounce(trampoline, { x: 445, y: 280 }), 1);
  assert.equal(trampolineBounce(trampoline, { x: 400, y: 305 }), 1);
  assert.equal(trampolineBounce(trampoline, { x: 435, y: 298 }), 1);
  assert.equal(trampolineBounce({ ...trampoline, x: 500 }, trampoline), 1);
});

test('Sky gains solid rocks at the hook milestone, with an open route around them', () => {
  assert.deepEqual(stage('sky', 0, 29).obstacles, []);
  assert.deepEqual(stage('land', 0, 30).obstacles, []);
  assert.deepEqual(stage('ocean', 0, 30).obstacles, []);
  const obstacles = stage('sky', 1, 30).obstacles;
  assert.ok(obstacles.length > 1);
  for (const rock of obstacles) {
    assert.equal(terrainHeight(obstacles, rock.x, rock.y), rock.height);
    assert.equal(terrainHeight(obstacles, rock.x, rock.y + rock.halfDepth + 1), 0);
  }
});

test('grappling picks the closest nearby ring in the direction the fighter faces', () => {
  const [rock] = stage('sky', 0, 30).obstacles;
  const farther = { ...rock, x: rock.x + 50 };
  const rings = [farther, rock];
  const player = { x: rock.x - 90, y: rock.y, facing: 1 };
  assert.equal(grappleTarget(player, rings), rock);
  assert.equal(grappleTarget({ ...player, facing: -1 }, rings), undefined);
  assert.equal(grappleTarget({ ...player, x: rock.x + 80, facing: -1 }, rings), farther);
  assert.equal(grappleTarget({ ...player, x: rock.x - 215 }, rings), undefined);
  assert.equal(grappleTarget({ ...player, y: rock.y + 75 }, rings), undefined);
});

test('pilots cruise above the ground but stay in reach of a nearby rival', () => {
  const obstacles = stage('sky', 0, 40).obstacles;
  const rival = { x: 200, y: 293, z: 0 };
  for (const level of [40, 50]) {
    const pilot = { ...character('human', 'sky', level), x: 155, y: 293, equipped: true };
    const altitude = supportHeight(pilot, obstacles);
    assert.ok(altitude > 0);
    assert.ok(canStrike({ ...pilot, z: altitude }, rival, pilot.range));
    assert.ok(canStrike(rival, { ...pilot, z: altitude }, 5));
    assert.equal(supportHeight({ ...pilot, equipped: false }, obstacles), 0);
  }
  for (const habitat of ['land', 'ocean']) {
    const driver = { ...character('human', habitat, 50), x: 155, y: 293, equipped: true };
    assert.equal(supportHeight(driver, []), 0);
  }
});

test('the gear roadmap shows the next item up to the level that unlocks it', () => {
  for (const habitat of ['sky', 'land', 'ocean']) {
    const roadmap = gearUnlocks(habitat, 1);
    assert.deepEqual(roadmap.map(({ level }) => level), [10, 20, 30, 40, 50]);
    assert.deepEqual(roadmap.map(({ state }) => state), ['next', 'locked', 'locked', 'locked', 'locked']);
    for (const { item, level } of roadmap) {
      const before = gearUnlocks(habitat, levelFor(level * 100 - 1));
      const atMilestone = gearUnlocks(habitat, level);
      assert.equal(before.find(({ state }) => state === 'next').item, item);
      assert.equal(atMilestone.find(entry => entry.item === item).state, 'unlocked');
      assert.equal(item, character('human', habitat, level).gear);
      assert.equal(atMilestone.find(({ state }) => state === 'next')?.level, level < 50 ? level + 10 : undefined);
    }
  }
});

test('humans unlock each habitat item at its XP threshold, not before it', () => {
  const items = {
    sky: ['Lasso', 'Trampoline', 'Grappling hook', 'Plane', 'Bomber'],
    ocean: ['Fishing rod', 'Fishing net', 'Canoe', 'Boat', 'Submarine'],
    land: ['Running shoes', 'Scooter', 'Bike', 'Garbage truck', 'Tank'],
  };
  for (const [habitat, gear] of Object.entries(items)) {
    for (const [index, item] of gear.entries()) {
      const xp = (index + 1) * 1000;
      const previousItem = character('human', habitat, levelFor(xp - 1)).gear?.name;
      assert.equal(previousItem, gear[index - 1]);
      assert.equal(character('human', habitat, levelFor(xp)).gear.name, item);
    }
  }
});

test('XP crosses upgrade boundaries without skipping the starting or final level', () => {
  assert.equal(levelFor(0), 1);
  assert.equal(tierFor(levelFor(999)), 0);
  assert.equal(character('animal', 'sky', levelFor(1000)).name, 'Vulture');
  assert.equal(character('human', 'sky', levelFor(3000)).gear.name, 'Grappling hook');
  assert.equal(levelFor(5500), 50);
  assert.equal(rewardFor(49), 450);
  assert.equal(rewardFor(50), 550);
});

test('stages cycle the local biomes and weather without switching habitats', () => {
  const arenas = {
    land: ['Forest', 'Plains', 'Desert', 'City'],
    sky: ['Rocky ledge', 'Cloud islands', 'Thunderheads', 'Treetops'],
    ocean: ['Coral reef', 'Kelp forest', 'Deep trench', 'Open sea'],
  };
  for (const [habitat, biomes] of Object.entries(arenas)) {
    for (const [round, biome] of biomes.entries()) {
      assert.equal(stage(habitat, round).biome, biome);
      const endless = stage(habitat, round + biomes.length, 50);
      assert.equal(endless.habitat, habitat);
      assert.equal(endless.biome, biome);
    }
  }
  assert.notEqual(stage('sky', 3).weather.name, stage('sky', 4).weather.name);
});

test('a Sky animal stays an Owl until the win that reaches level 10', () => {
  const habitatBefore = stage('sky', 19).habitat;
  const xpBefore = 950;
  const levelBefore = levelFor(xpBefore);
  assert.equal(character('animal', habitatBefore, levelBefore).name, 'Owl');
  const habitatAfter = stage('sky', 20).habitat;
  const levelAfter = levelFor(xpBefore + rewardFor(levelBefore));
  assert.equal(levelAfter, 10);
  assert.equal(habitatAfter, habitatBefore);
  assert.equal(character('animal', habitatAfter, levelAfter).name, 'Vulture');
});
