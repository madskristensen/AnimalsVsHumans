import { test } from 'node:test';
import assert from 'node:assert/strict';
import { character, levelFor, rewardFor, stage, tierFor } from './rules.mjs';

test('XP crosses upgrade boundaries without skipping the starting or final level', () => {
  assert.equal(levelFor(0), 1);
  assert.equal(tierFor(levelFor(999)), 0);
  assert.equal(character('animal', 'sky', levelFor(1000)).name, 'Vulture');
  assert.equal(character('human', 'sky', levelFor(3000)).gear.name, 'Grappling hook');
  assert.equal(levelFor(5500), 50);
  assert.equal(rewardFor(49), 450);
  assert.equal(rewardFor(50), 550);
});

test('habitat rotation begins at the chosen habitat and wraps', () => {
  assert.equal(stage('sky', 0).biome, 'Rocky ledge');
  assert.equal(stage('sky', 3).biome, 'Treetops');
  assert.equal(stage('sky', 4).habitat, 'ocean');
  assert.notEqual(stage('sky', 3).weather.name, stage('sky', 4).weather.name);
  assert.equal(stage('sky', 12).habitat, 'sky');
});