import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { runInNewContext } from 'node:vm';

const source = await readFile(new URL('./sw.js', import.meta.url), 'utf8');
const prefix = 'animals-vs-humans:https://example.test/game/:';

function worker({ active = true, keys = [], failPrecache = false } = {}) {
  const handlers = new Map();
  const calls = [];
  const caches = {
    async open(name) {
      calls.push(['open', name]);
      return { async addAll(requests) {
        calls.push(['precache', requests.length]);
        if (failPrecache) throw new Error('Precache failed');
      } };
    },
    async keys() { return keys; },
    async delete(name) { calls.push(['delete', name]); },
  };
  const self = {
    registration: { scope: 'https://example.test/game/', active: active ? {} : null },
    location: { hostname: 'example.test' },
    clients: { async claim() { calls.push(['claim']); } },
    async skipWaiting() { calls.push(['skipWaiting']); },
    addEventListener(type, handler) { handlers.set(type, handler); },
  };
  runInNewContext(source, { self, caches, Request: class { constructor(url) { this.url = url; } }, URL });
  const dispatch = async (type, data) => {
    let task;
    handlers.get(type)({ data, waitUntil(promise) { task = promise; } });
    await task;
  };
  return { calls, dispatch };
}

test('first installs and legacy versions activate after the new cache is ready', async () => {
  for (const options of [{ active: false }, { keys: [`${prefix}34`] }]) {
    const sw = worker(options);
    await sw.dispatch('install');
    assert.deepEqual(sw.calls.map(([name]) => name), ['open', 'precache', 'skipWaiting']);
  }
});

test('existing releases wait for the player to accept the update', async () => {
  const sw = worker({ keys: [`${prefix}abc123`] });
  await sw.dispatch('install');
  assert.equal(sw.calls.some(([name]) => name === 'skipWaiting'), false);
  await sw.dispatch('message', { type: 'OTHER' });
  assert.equal(sw.calls.some(([name]) => name === 'skipWaiting'), false);
  await sw.dispatch('message', { type: 'SKIP_WAITING' });
  assert.equal(sw.calls.filter(([name]) => name === 'skipWaiting').length, 1);
});

test('a failed download never activates the incomplete update', async () => {
  const sw = worker({ active: false, failPrecache: true });
  await assert.rejects(sw.dispatch('install'), /Precache failed/);
  assert.equal(sw.calls.some(([name]) => name === 'skipWaiting'), false);
});

test('activation removes only obsolete caches for this game', async () => {
  const sw = worker({ keys: [`${prefix}abc123`, `${prefix}local`, 'another-game'] });
  await sw.dispatch('activate');
  assert.deepEqual(sw.calls, [['delete', `${prefix}abc123`], ['claim']]);
});