import { canStrike, character, chooseMythic, coinsAfterBattle, gearUnlocks, grappleTarget, habitats, levelBonusCoins, levelFor, maxLevel, rewardFor, stage, supportHeight, terrainHeight, tierFor,
  trampolineBounce, trampolineFootprint } from './rules.mjs';
import { playSound, setBattleMusic, setMuted, soundSupported, unlockSound } from './sound.mjs';

const $ = id => document.getElementById(id);
const setup = $('setup');
const arena = $('match');
const sprites = $('sprites');
const rides = $('rides');
const skyArt = $('sky-art');
const gearArt = $('gear-art');
const stick = $('move-stick');
const canvas = $('world');
const ctx = canvas.getContext('2d');
const height = canvas.height;
const extent = 2040;
const spriteWidth = 144;
const spriteHeight = 110;
const gearSpriteWidth = 48;
const gearSpriteHeight = 32;
const jumpSpeed = 340;
let width = canvas.width;
let pixelScale = 1;
const storageKey = 'animals-vs-humans:progress:1';
const bindings = {
  up: ['ArrowUp', 'KeyW'], down: ['ArrowDown', 'KeyS'], left: ['ArrowLeft', 'KeyA'], right: ['ArrowRight', 'KeyD'],
  jump: ['Space'], boost: ['ShiftLeft', 'ShiftRight'], attack: ['KeyF'], gear: ['KeyE'],
};
const gameKeys = new Map(Object.entries(bindings).flatMap(([name, codes]) => codes.map(code => [code, name])));
const controls = [
  ['jump', 'Jump'], ['boost', 'Boost'], ['attack', 'Attack'], ['gear', 'Gear'],
];
const pressed = new Set();
const pointers = new Map();
const buffered = new Map();
const palettes = {
  Forest: ['#5e9c99', '#e2d3a0', '#5c8180', '#274c47', '#b0d085'],
  Plains: ['#73adca', '#f5e8aa', '#9fa96a', '#606c40', '#f2da90'],
  Desert: ['#dc795a', '#ffe0a6', '#bd794c', '#83513a', '#ffd095'],
  City: ['#454273', '#db8c8f', '#776383', '#37364e', '#ffc38b'],
  'Rocky ledge': ['#41456e', '#ffc081', '#81728b', '#344961', '#fac888'],
  'Cloud islands': ['#528cce', '#d6eafa', '#85b6dc', '#4a719c', '#d9f4ff'],
  Thunderheads: ['#292744', '#72698e', '#575470', '#343d58', '#c9a8ff'],
  Treetops: ['#4e8b8b', '#f4d49c', '#749d7d', '#335d50', '#d4e59e'],
  'Coral reef': ['#3d9da6', '#265578', '#46869a', '#143e59', '#81ddd0'],
  'Kelp forest': ['#469e86', '#245854', '#448571', '#174742', '#ace5a4'],
  'Deep trench': ['#212952', '#454371', '#33395f', '#191d3e', '#b298ff'],
  'Open sea': ['#317bbc', '#307bc1', '#34699d', '#233f71', '#95dfff'],
};
const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
const lerp = (from, to, amount) => from + (to - from) * amount;
const progress = { land: 0, sky: 0, ocean: 0 };
const cleared = new Set();
let wallet = { coins: 0, mythics: {} };
let legacyXp = 0;
let match;
let updatePending = false;
let muted = false;
let stickPointer;
let steerX = 0;
let steerY = 0;

new ResizeObserver(([entry]) => {
  const { width: cssWidth, height: cssHeight } = entry.contentRect;
  if (!cssWidth || !cssHeight) return;
  const density = Math.min(window.devicePixelRatio, 2);
  canvas.width = Math.round(cssWidth * density);
  canvas.height = Math.round(cssHeight * density);
  width = Math.min(height * cssWidth / cssHeight, extent);
  pixelScale = Math.min(canvas.width / width, canvas.height / height);
}).observe(canvas);

function show(id, text) {
  $(id).textContent = text;
  $(id).hidden = !text;
}

try {
  const saved = JSON.parse(localStorage.getItem(storageKey));
  if (saved !== null) {
    const { xp, animal, human, cleared: savedClears = [], wallet: savedWallet, pendingXp = 0 } = saved;
    const habitatKeys = Object.keys(habitats);
    const validCount = value => Number.isSafeInteger(value) && value >= 0;
    if (xp === undefined ? ![animal, human, animal + human].every(validCount)
      : !validCount(pendingXp) || !habitatKeys.every(key => validCount(xp?.[key]))) {
      throw new Error('Invalid saved XP');
    }
    if (!Array.isArray(savedClears) || !savedClears.every(key => typeof key === 'string' && /^(animal|human):(land|sky|ocean)$/.test(key))) {
      console.warn('Invalid saved habitat clears.');
      show('storage-notice', 'Habitat clears could not be read. Your XP was restored.');
    } else {
      for (const key of savedClears) cleared.add(key);
    }
    if (xp === undefined) {
      legacyXp = animal + human;
      for (const habitat of habitatKeys) {
        if (cleared.has(`animal:${habitat}`) || cleared.has(`human:${habitat}`)) {
          const completedXp = maxLevel * 100;
          progress[habitat] = completedXp;
          legacyXp = Math.max(0, legacyXp - completedXp);
        }
      }
    } else {
      for (const habitat of habitatKeys) progress[habitat] = xp[habitat];
      legacyXp = pendingXp;
    }
    if (savedWallet !== undefined) {
      const mythics = savedWallet?.mythics;
      if (xp === undefined || !validCount(savedWallet?.coins) || !mythics || typeof mythics !== 'object' || Array.isArray(mythics)
        || !Object.entries(mythics).every(([key, state]) => Object.hasOwn(habitats, key) && (state === 'owned' || state === 'equipped'))) {
        console.warn('Invalid saved mythic wallet.');
        show('storage-notice', 'Coins and mythic creatures could not be read. Your XP was restored.');
      } else {
        wallet = savedWallet;
        const items = savedWallet.mythicGear;
        if (items !== undefined && (!items || typeof items !== 'object' || Array.isArray(items)
          || !Object.entries(items).every(([key, state]) => Object.hasOwn(habitats, key) && (state === 'owned' || state === 'equipped')))) {
          console.warn('Invalid saved mythic items.');
          show('storage-notice', 'Mythic items could not be read. Your coins and creatures were restored.');
          wallet = { ...savedWallet, mythicGear: {} };
        }
      }
    }
  }
} catch (error) {
  console.warn('Could not read saved progress.', error);
  show('storage-notice', 'Saved XP could not be read. Your adventure starts with no XP.');
}

function updateProgress() {
  for (const [habitat, xp] of Object.entries(progress)) {
    $(`${habitat}-progress`).textContent = `Lv ${levelFor(xp)} · ${xp} XP`;
  }
  show('legacy-notice', legacyXp ? `${legacyXp} saved XP will go to the first habitat you start.` : '');
  updateSetup();
}

function saveProgress() {
  try {
    localStorage.setItem(storageKey, JSON.stringify({ xp: progress, cleared: [...cleared], wallet, pendingXp: legacyXp }));
    show('storage-notice', '');
  } catch (error) {
    console.warn('Could not save progress.', error);
    show('storage-notice', 'Progress could not be saved. It will last only until you close or reload this page.');
  }
}

function gearIcon(item) {
  const namespace = 'http://www.w3.org/2000/svg';
  const icon = document.createElementNS(namespace, 'svg');
  icon.setAttribute('class', 'gear-icon');
  icon.setAttribute('viewBox', `0 0 ${gearSpriteWidth} ${gearSpriteHeight}`);
  icon.setAttribute('aria-hidden', 'true');
  const art = document.createElementNS(namespace, 'use');
  art.setAttribute('href', `./gear-icons.svg#${item.icon}`);
  icon.append(art);
  return icon;
}

function updateSetup() {
  const choices = new FormData(setup);
  const side = choices.get('side');
  const habitat = choices.get('habitat');
  const complete = cleared.has(`${side}:${habitat}`);
  $('play-label').textContent = complete ? 'Start Endless' : 'Start Adventure';
  $('play-tip').textContent = complete ? `Habitat complete! Endless stays at Level ${maxLevel}.`
    : 'Play with arrow keys or the on-screen thumbstick.';
  updateMythicShop(side);
  updateGearRoadmap(side, habitat);
}

function updateMythicShop(side = new FormData(setup).get('side')) {
  $('coin-balance').textContent = `${wallet.coins} coins`;
  $('mythic-creatures').hidden = side !== 'animal';
  $('mythic-items').hidden = side !== 'human';
  for (const card of $('mythic-shop').querySelectorAll('[data-habitat]')) {
    const habitat = card.dataset.habitat;
    const human = card.dataset.side === 'human';
    const item = human ? habitats[habitat].mythicGear : habitats[habitat].mythic;
    const { cost, name } = item;
    const state = (human ? wallet.mythicGear : wallet.mythics)?.[habitat];
    const button = card.querySelector('button');
    button.textContent = state === 'equipped' ? (human ? 'Use regular item' : 'Use regular animal')
      : state === 'owned' ? (human ? `Equip ${name}` : `Play as ${name}`) : `Buy for ${cost} coins`;
    button.setAttribute('aria-label', `${name}: ${button.textContent}`);
    button.disabled = !state && wallet.coins < cost;
    card.querySelector('.mythic-status').textContent = state === 'equipped' ? `Selected for ${human ? 'Human' : 'Animal'}.` : state === 'owned' ? 'Owned.'
      : wallet.coins < cost ? `Earn ${cost - wallet.coins} more coins.` : 'Ready to buy!';
    const preview = card.querySelector('canvas').getContext('2d');
    preview.clearRect(0, 0, spriteWidth, spriteHeight);
    if (human && gearArt.complete && gearArt.naturalWidth) {
      preview.drawImage(gearArt, 5 * gearSpriteWidth, habitats[habitat].spriteRow * gearSpriteHeight, gearSpriteWidth, gearSpriteHeight,
        0, 7, spriteWidth, 96);
    } else if (!human && sprites.complete && sprites.naturalWidth) {
      const { sprite } = character('animal', habitat, 1, true);
      preview.drawImage(sprites, sprite.column * spriteWidth, sprite.row * spriteHeight, spriteWidth, spriteHeight, 0, 0, spriteWidth, spriteHeight);
    }
  }
}

function updateGearRoadmap(side, habitat) {
  $('gear-roadmap-title').textContent = side === 'human' ? 'Human item unlocks' : 'Human rival item unlocks';
  const unlocks = gearUnlocks(habitat, levelFor(progress[habitat] + legacyXp));
  $('gear-milestones').replaceChildren(...unlocks.map(({ item, level, state }) => {
    const milestone = document.createElement('li');
    milestone.dataset.state = state;
    const name = document.createElement('strong');
    name.textContent = item.name;
    const target = document.createElement('span');
    const status = state === 'unlocked' ? ' · Unlocked' : state === 'next' ? ' · Next' : '';
    target.textContent = `Level ${level}${status}`;
    milestone.append(gearIcon(item), name, target);
    return milestone;
  }));
  $('gear-roadmap').hidden = false;
}

function updateNextItem() {
  const preview = $('next-item');
  if (match.training) {
    preview.hidden = true;
    preview.replaceChildren();
    return;
  }
  const next = gearUnlocks(match.habitat, levelFor(progress[match.habitat])).find(({ state }) => state === 'next');
  preview.hidden = !next;
  if (!next) {
    preview.replaceChildren();
    return;
  }
  const label = match.side === 'human' ? 'Next item' : "Rival's next item";
  preview.replaceChildren(gearIcon(next.item), `${label}: ${next.item.name} at Level ${next.level}`);
}

function fighter(side, level, x, index) {
  const stats = character(side, match.scene.habitat, level, index === 0 && match.mythic);
  return { ...stats, maxHp: stats.hp, x, y: 293, z: 0, vz: 0, energy: 100, ready: 0, windup: 0,
    hit: 0, swing: 0, shield: 0, equipped: false, gearUsed: false, gearTime: 0, landingAircraft: false,
    index, facing: index ? -1 : 1, step: 0, moving: false, boostSoundPlayed: false };
}

function action(name) {
  if (bindings[name].some(code => pressed.has(code))) return true;
  for (const input of pointers.values()) if (input.name === name) return true;
  return false;
}

function clearInput() {
  pressed.clear();
  buffered.clear();
  for (const { button } of pointers.values()) button.classList.remove('active');
  pointers.clear();
  if (stickPointer !== undefined) clearStick();
}

function clearStick() {
  const pointer = stickPointer;
  stickPointer = undefined;
  steerX = 0;
  steerY = 0;
  stick.style.removeProperty('--stick-x');
  stick.style.removeProperty('--stick-y');
  stick.classList.remove('active');
  if (stick.hasPointerCapture(pointer)) stick.releasePointerCapture(pointer);
}

function steer(event) {
  if (event.pointerId !== stickPointer) return;
  const bounds = stick.getBoundingClientRect();
  const radius = bounds.width * .29;
  const dx = event.clientX - bounds.left - bounds.width / 2;
  const dy = event.clientY - bounds.top - bounds.height / 2;
  const distance = Math.hypot(dx, dy);
  const power = clamp((distance / radius - .14) / .86, 0, 1);
  const directionX = dx / (distance || 1);
  const directionY = dy / (distance || 1);
  steerX = directionX * power;
  steerY = directionY * power;
  stick.style.setProperty('--stick-x', `${directionX * Math.min(distance, radius)}px`);
  stick.style.setProperty('--stick-y', `${directionY * Math.min(distance, radius)}px`);
}

stick.addEventListener('pointerdown', event => {
  if (!match || match.paused || match.result || stickPointer !== undefined || event.button !== 0) return;
  event.preventDefault();
  stickPointer = event.pointerId;
  stick.setPointerCapture(event.pointerId);
  stick.classList.add('active');
  steer(event);
});
stick.addEventListener('pointermove', steer);
stick.addEventListener('lostpointercapture', event => {
  if (event.pointerId === stickPointer) clearStick();
});

function bufferAction(name) {
  if (name === 'attack' || name === 'jump' || name === 'gear') buffered.set(name, match.time + .15);
}

function performAction(name, perform, repeat = true) {
  if (((repeat && action(name)) || (buffered.get(name) ?? -1) >= match.time) && perform()) buffered.delete(name);
}

function setPaused(paused) {
  if (!match || match.result) return;
  if (!paused) unlockSound();
  match.paused = paused;
  setBattleMusic(!paused);
  clearInput();
  $('pause').textContent = paused ? 'Resume' : 'Pause';
  show('announcement', paused ? 'Paused' : '');
}

function updateGearControls(player) {
  const { gear, gearUsed, equipped } = player;
  if (!gear || gear.bonus) {
    $('gear-key').hidden = true;
    return;
  }
  let label = gear.bounce ? `Place ${gear.name}` : gear.name;
  let available = true;
  if (gear.ride !== undefined) {
    if (!gearUsed) label = `Board ${gear.name}`;
    else if (equipped && gear.damage) label = `Fire ${gear.name}`;
    else {
      label = equipped ? `${gear.name} active` : `${gear.name} used`;
      available = false;
    }
  }
  const button = $('controls').querySelector('[data-action=gear]');
  button.textContent = label;
  button.disabled = !available;
  $('gear-key').hidden = !available;
  $('gear-name').textContent = label;
}

function buildControls() {
  const [player, opponent] = match.players;
  const actions = controls.filter(([name]) => name !== 'gear' || (player.gear && !player.gear.bonus)).map(([name, label]) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.dataset.action = name;
    button.textContent = label;
    button.addEventListener('pointerdown', event => {
      if (match.paused || match.result || player.grapple || event.button !== 0) return;
      event.preventDefault();
      button.setPointerCapture(event.pointerId);
      pointers.set(event.pointerId, { name, button });
      button.classList.add('active');
      bufferAction(name);
    });
    button.addEventListener('lostpointercapture', event => {
      pointers.delete(event.pointerId);
      if (![...pointers.values()].some(input => input.button === button)) button.classList.remove('active');
    });
    button.addEventListener('click', event => {
      if (event.detail || match.paused || match.result || player.grapple) return;
      if (name === 'attack') attack(player, opponent);
      else if (name === 'gear') useGear(player, opponent);
      else if (name === 'jump') jump(player);
      else if (name === 'boost') player.assistedBoost = .3;
    });
    return button;
  });
  $('controls').replaceChildren(...actions);
}

function buildHud() {
  $('hud').replaceChildren(...match.players.map(player => {
    const card = document.createElement('div');
    card.className = 'fighter';
    card.innerHTML = '<strong></strong><small></small><div class="meters"><label>HP <progress class="health"></progress></label><label>Stamina <progress class="energy" max="100"></progress></label></div>';
    card.querySelector('strong').textContent = `${player.index ? 'Rival' : 'You'} · ${player.name} · Lv ${player.level}`;
    if (player.gear) {
      const item = document.createElement('span');
      item.className = 'gear-held';
      const bonus = player.gear.bonus ? ` (+${player.gear.bonus} speed)` : '';
      item.append(gearIcon(player.gear), `Item: ${player.gear.name}${bonus}`);
      card.append(item);
    }
    const [health, energy] = card.querySelectorAll('progress');
    player.hud = { detail: card.querySelector('small'), health, energy };
    return card;
  }));
}

function startRound(round) {
  const level = match.training ? 10 : match.endless ? maxLevel : levelFor(progress[match.habitat]);
  match.finale = !match.training && !match.endless && level === maxLevel;
  match.intro = round === 0 && level < maxLevel;
  match.round = round;
  match.scene = stage(match.habitat, round, level);
  match.camera = 0;
  match.time = 0;
  match.feedback = null;
  match.trampoline = null;
  match.result = '';
  match.paused = false;
  const other = match.side === 'human' ? 'animal' : 'human';
  match.players = [fighter(match.side, level, 155, 0), fighter(other, level, 1180, 1)];
  if (match.training) {
    match.lesson = 'move';
    match.lessonDistance = 0;
    match.players[1].x = 440;
    match.players[1].hp = match.players[1].maxHp = 500;
  }
  const { biome, weather, habitat } = match.scene;
  $('match-title').textContent = match.training ? 'Practice · Tutorial' : match.endless ? `Endless · Round ${round + 1}`
    : match.finale ? `Adventure · Level ${maxLevel} Finale` : `Adventure · Stage ${round + 1}`;
  $('location').textContent = `${biome} · ${weather.name} · ${habitat}`;
  $('pause').disabled = false;
  $('pause').textContent = 'Pause';
  $('next').hidden = true;
  show('announcement', '');
  clearInput();
  buildHud();
  buildControls();
  updateGearControls(match.players[0]);
  updateNextItem();
  setBattleMusic(true);
  $('pause').focus({ preventScroll: true });
  window.scrollTo(0, 0);
}

async function start(choices, training = false) {
  $('play').disabled = true;
  $('training').disabled = true;
  try { await Promise.all([sprites.decode(), rides.decode(), skyArt.decode(), gearArt.decode()]); }
  catch (error) {
    console.warn('Could not load the game artwork.', error);
    show('art-notice', 'The game artwork could not load. Try reloading the page.');
    return;
  } finally { $('play').disabled = false; $('training').disabled = false; }
  const side = training ? 'human' : choices.get('side');
  const habitat = training ? 'sky' : choices.get('habitat');
  if (!training && legacyXp) {
    progress[habitat] += legacyXp;
    legacyXp = 0;
    saveProgress();
    updateProgress();
  }
  const mythic = !training && (side === 'human' ? wallet.mythicGear : wallet.mythics)?.[habitat] === 'equipped';
  match = { side, habitat, endless: !training && cleared.has(`${side}:${habitat}`), mythic, training };
  $('lobby').hidden = true;
  arena.hidden = false;
  startRound(0);
}

function finish(winner, loser) {
  const won = winner.index === 0;
  const completed = won && match.finale;
  const clearMessage = completed ? 'Habitat complete! Endless unlocked.' : match.endless ? 'Round clear!' : 'Stage clear!';
  const reward = rewardFor(loser.level);
  const xp = progress[match.habitat];
  const levelBonus = won && !match.training ? levelBonusCoins(xp, xp + reward) : 0;
  const newBalance = coinsAfterBattle(wallet.coins, won) + levelBonus;
  const coinChange = newBalance - wallet.coins;
  wallet.coins = newBalance;
  match.result = won ? `${clearMessage} +${reward} XP · +${coinChange} coins`
    : `Your rival won this round! · ${coinChange ? `${coinChange} coins` : 'No coins to lose.'}`;
  if (levelBonus) match.result += ` (${levelBonus} level bonus)`;
  match.won = won;
  setBattleMusic(false);
  if (won) {
    playSound('clear');
    progress[match.habitat] += reward;
    if (completed) cleared.add(`${match.side}:${match.habitat}`);
    const nextFighter = character(winner.side, match.habitat, levelFor(progress[match.habitat]), match.mythic);
    if (nextFighter.name !== winner.name) {
      match.result += ` · Level ${nextFighter.level}: Your ${winner.name} evolved into a ${nextFighter.name}!`;
    } else if (nextFighter.gear && nextFighter.gear !== winner.gear) {
      const tip = nextFighter.gear.bonus ? 'They make you faster automatically next stage.' : 'Use it next stage with E or its touch button.';
      match.result += ` · Level ${nextFighter.level}: You unlocked ${nextFighter.gear.name}! ${tip}`;
    }
    updateNextItem();
  }
  if (won || coinChange) {
    saveProgress();
    updateProgress();
  }
  clearInput();
  show('announcement', match.result);
  $('pause').disabled = true;
  $('next').hidden = false;
  $('next').textContent = !won ? 'Try again' : completed ? 'Play Endless' : match.endless ? 'Next round' : 'Next stage';
  $('next').focus();
}

sprites.addEventListener('load', updateSetup);
gearArt.addEventListener('load', updateSetup);
setup.addEventListener('change', updateSetup);
$('mythic-shop').addEventListener('click', event => {
  const button = event.target.closest('button[data-mythic]');
  if (!button) return;
  const habitat = button.dataset.mythic;
  const side = button.closest('[data-side]').dataset.side;
  const nextWallet = chooseMythic(wallet, habitat, side);
  if (!nextWallet) {
    updateMythicShop();
    return;
  }
  wallet = nextWallet;
  saveProgress();
  updateMythicShop();
});
function launch(training = false) {
  unlockSound();
  const root = document.documentElement;
  if (!document.fullscreenElement && document.fullscreenEnabled && typeof root.requestFullscreen === 'function') {
    root.requestFullscreen().then(() => show('screen-notice', ''), error => {
      console.warn('Browser did not enter fullscreen.', error);
      show('screen-notice', 'The browser kept its toolbar. The arena still fills this tab.');
    });
  }
  start(new FormData(setup), training);
}
setup.addEventListener('submit', event => {
  event.preventDefault();
  launch();
});
$('training').addEventListener('click', () => launch(true));
$('next').addEventListener('click', () => {
  unlockSound();
  if (match.training) {
    $('leave').click();
  } else if (match.finale && match.won) {
    match.endless = true;
    startRound(0);
  } else {
    startRound(match.round + Number(match.won));
  }
});
$('pause').addEventListener('click', () => setPaused(!match.paused));
const soundButton = $('sound');
soundButton.hidden = !soundSupported;
soundButton.addEventListener('click', () => {
  muted = !muted;
  setMuted(muted);
  soundButton.setAttribute('aria-pressed', String(!muted));
  $('sound-state').textContent = muted ? ': Off' : ': On';
});
$('leave').addEventListener('click', () => {
  clearInput();
  setBattleMusic(false);
  match = undefined;
  arena.hidden = true;
  $('lobby').hidden = false;
  $('play').focus();
});

window.addEventListener('keydown', event => {
  if (!match || event.ctrlKey || event.altKey || event.metaKey) return;
  if (event.code === 'Space' && event.target === soundButton) return;
  if (event.code === 'Escape' && !event.repeat && !document.fullscreenElement) {
    event.preventDefault();
    setPaused(!match.paused);
  }
  if (!match.paused && !match.result && gameKeys.has(event.code)) {
    event.preventDefault();
    pressed.add(event.code);
    if (!event.repeat) bufferAction(gameKeys.get(event.code));
  }
});
window.addEventListener('keyup', event => pressed.delete(event.code));
window.addEventListener('blur', () => setPaused(true));
document.addEventListener('visibilitychange', () => { if (document.hidden) setPaused(true); });

function launchJump(player, multiplier) {
  player.vz = jumpSpeed * multiplier;
  if (!player.index || multiplier > 1) playSound('jump');
}

function jump(player) {
  if (player.vz !== 0 || player.energy < 12 || player.landingAircraft || player.z !== supportHeight(player, match.scene.obstacles)) return false;
  launchJump(player, trampolineBounce(match.trampoline, player));
  player.energy -= 12;
  if (!player.index && match.training && match.lesson === 'jump') match.lesson = 'boost';
  return true;
}

function combatFeedback(text) {
  match.feedback = { text, until: match.time + .8 };
}

function strike(player, opponent, damage, range, assisted = false) {
  player.swing = .20;
  player.facing = Math.sign(opponent.x - player.x) || player.facing;
  if (!canStrike(player, opponent, range, assisted)) {
    if (player.index === 0) {
      playSound('swing');
      combatFeedback('Miss! Move closer and line up with your rival.');
    }
    return false;
  }
  const absorbed = Math.min(opponent.shield, damage);
  opponent.shield -= absorbed;
  const hpLost = Math.min(opponent.hp, damage - absorbed);
  opponent.hp = Math.max(match.training ? 1 : 0, opponent.hp - (damage - absorbed));
  opponent.hit = .25;
  playSound('hit');
  if (player.index === 0) combatFeedback(hpLost ? `Hit! Rival lost ${hpLost} HP.` : `Hit! Rival's shield absorbed ${absorbed} damage.`);
  if (!opponent.hp) finish(player, opponent);
  return true;
}

function attack(player, opponent) {
  if (player.ready > 0 || player.energy < 9) return false;
  player.ready = player.index === 0 ? .48 : .68;
  player.energy -= 9;
  const hit = strike(player, opponent, player.damage, player.range, player.index === 0);
  if (hit && !player.index && match.training && match.lesson === 'attack') match.lesson = 'gear';
  return true;
}

function showGearEffect(player, target, kind = player.gear.icon) {
  const reach = (player.gear.range ?? 2) * 21;
  const dx = target.x - player.x;
  const endX = player.x + clamp(dx, -reach, reach);
  player.gearEffect = { kind, start: performance.now(), x: player.x, y: player.y - player.z - 55,
    endX, endY: target.y - (target.z ?? 0) - 48 };
}

function useGear(player, opponent) {
  const gear = player.gear;
  if (!gear || gear.bonus) return false;
  if (gear.bounce) {
    const moved = Boolean(match.trampoline);
    const x = clamp(player.x + player.facing * (trampolineFootprint.x + 10), gearSpriteWidth, extent - gearSpriteWidth);
    match.trampoline = { x, y: player.y, bounce: gear.bounce, owner: player };
    showGearEffect(player, { x, y: player.y }, 'trampoline');
    player.gearUsed = true;
    if (!player.index) combatFeedback(`Trampoline ${moved ? 'moved' : 'placed'}! Jump on it to bounce.`);
    return true;
  }
      if (gear.ride !== undefined) showGearEffect(player, player, 'board');
  if (gear.speed) {
    if (!player.gearUsed) {
      player.gearUsed = true;
      player.equipped = true;
      player.shield = (gear.hp ?? 0) + (gear.armor ?? 0);
      player.gearTime = gear.duration ?? 0;
      if (gear.ride !== undefined && !player.index) {
        updateGearControls(player);
        playSound('boost');
        combatFeedback(gear.flight ? 'Taking off! Use Jump to climb.' : `${gear.name} boarded! Use your usual controls to steer.`);
      }
      return true;
    }
    if (!player.equipped || !gear.damage) return false;
  }
  const energyCost = gear.mythic ? 9 : 18;
  if (player.ready > 0 || player.energy < energyCost) return false;
  if (gear.grapple && !player.index) {
    const anchor = grappleTarget(player, match.scene.obstacles);
    if (anchor) {
      player.grapple = { anchor, x: player.x, y: player.y, z: player.z, elapsed: 0,
        destination: anchor.x + (anchor.halfWidth + 38) * player.facing };
      player.ready = .8;
      player.energy -= 18;
      playSound('boost');
      showGearEffect(player, anchor, 'hook');
      combatFeedback('Hooked! Hold tight!');
      return true;
    }
    if (!canStrike(player, opponent, gear.range)) {
      combatFeedback('Face a nearby gold ring to grapple.');
      return true;
    }
  }
  player.ready = gear.mythic ? .6 : 1.65;
  player.energy -= energyCost;
  showGearEffect(player, opponent);
  const hit = strike(player, opponent, gear.damage ?? player.damage, gear.range);
  if (hit && !player.index && match.training && match.lesson === 'gear') {
    match.result = 'Training complete! You are ready for an adventure.';
    match.won = true;
    setBattleMusic(false);
    playSound('clear');
    clearInput();
    show('announcement', match.result);
    $('pause').disabled = true;
    $('next').hidden = false;
    $('next').textContent = 'Back to menu';
    $('next').focus();
  }
  return true;
}

function move(player, dx, dy, boost, dt) {
  const gear = player.equipped ? player.gear : null;
  const speed = (gear?.speed ?? player.speed) + (player.gear?.bonus ?? 0);
  const pace = (90 + speed * 2.4) * match.scene.weather.speed * (boost ? 1.65 : 1) * dt / Math.max(1, Math.hypot(dx, dy));
  let x = player.x + dx * pace;
  let y = clamp(player.y + dy * pace * .72, 174, 362);
  const opponent = match.players[1 - player.index];
  if (Math.abs(y - opponent.y) < 32 && Math.abs(player.z - opponent.z) < 48) {
    if (dx > 0 && player.x <= opponent.x) x = Math.min(x, Math.max(player.x, opponent.x - 49));
    if (dx < 0 && player.x >= opponent.x) x = Math.max(x, Math.min(player.x, opponent.x + 49));
  }
  x = clamp(x, 42, extent - 42);
  const obstacles = match.scene.obstacles;
  if (terrainHeight(obstacles, x, player.y) > player.z) x = player.x;
  if (terrainHeight(obstacles, x, y) > player.z) y = player.y;
  const distance = Math.hypot(x - player.x, y - player.y);
  if (!player.index && match.training && match.lesson === 'move') {
    match.lessonDistance += distance;
    if (match.lessonDistance >= 40) match.lesson = 'jump';
  }
  player.moving = distance > 0;
  player.step += distance * .12;
  if (dx) player.facing = Math.sign(dx);
  player.x = x;
  player.y = y;
}

function humanControl(player, opponent, dt) {
  const input = name => Number(action(name));
  const keyX = input('right') - input('left');
  const keyY = input('down') - input('up');
  const dx = keyX || keyY ? keyX : steerX;
  const dy = keyX || keyY ? keyY : steerY;
  player.assistedBoost = Math.max(0, (player.assistedBoost ?? 0) - dt);
  const boostRequested = (action('boost') || player.assistedBoost > 0) && (dx || dy);
  const boost = boostRequested && player.energy > 5;
  if (boost && match.training && match.lesson === 'boost') match.lesson = 'attack';
  if (!boostRequested) player.boostSoundPlayed = false;
  if (boost) {
    player.energy -= 36 * dt;
    if (!player.boostSoundPlayed) {
      playSound('boost');
      player.boostSoundPlayed = true;
    }
  }
  move(player, dx, dy, boost, dt);
  performAction('jump', () => jump(player));
  performAction('gear', () => useGear(player, opponent), !player.gear?.bounce && !player.gear?.grapple);
  if (!match.result) performAction('attack', () => attack(player, opponent));
}

function rival(player, opponent, dt) {
  const dx = opponent.x - player.x;
  const dy = opponent.y - player.y;
  const distance = Math.abs(dx);
  if (distance > 440) return;
  const gear = player.gear;
  if (gear && !player.gearUsed && (gear.speed || gear.bounce)) useGear(player, opponent);
  if (player.windup > 0) {
    player.windup = Math.max(0, player.windup - dt);
    if (player.windup === 0) {
      if (player.special) useGear(player, opponent);
      else attack(player, opponent);
      player.ready = Math.max(player.ready, match.intro ? 1.4 : 1.05);
    }
    return;
  }
  const special = gear?.range && (!gear.speed || player.equipped) && player.energy >= 18 && distance > player.range * 21;
  const range = (special ? gear.range : player.range) * 21;
  if (distance < range * .92 && Math.abs(dy) < 42 && player.ready === 0) {
    player.special = special;
    player.windup = match.intro ? 1 : .64;
    return;
  }
  const detour = match.scene.obstacles.find(rock => player.z < rock.height && Math.abs(rock.x - player.x) < rock.halfWidth + 60
    && rock.x + rock.halfWidth > Math.min(player.x, opponent.x) && rock.x - rock.halfWidth < Math.max(player.x, opponent.x)
    && Math.abs(rock.y - opponent.y) < rock.halfDepth + 14);
  const lane = detour ? detour.y + detour.halfDepth + 20 - player.y : dy;
  move(player, distance > Math.min(range * .72, 90) ? Math.sign(dx) * .59 : 0, Math.abs(lane) > 14 ? Math.sign(lane) * .55 : 0, false, dt);
}

function advanceGrapple(player, dt) {
  const pull = player.grapple;
  pull.elapsed += dt;
  const time = Math.min(1, pull.elapsed / .65);
  const across = clamp((time - .18) / .62, 0, 1);
  const lift = Math.min(time / .18, 1);
  const lower = Math.max((time - .8) / .2, 0);
  player.x = lerp(pull.x, pull.destination, across);
  player.y = lerp(pull.y, pull.anchor.y, across);
  player.z = lerp(pull.z, pull.anchor.height + 50, lift) * (1 - lower);
  player.vz = 0;
  if (time === 1) player.grapple = null;
}

function update(dt) {
  for (const player of match.players) {
    player.moving = false;
    for (const timer of ['ready', 'hit', 'swing']) player[timer] = Math.max(0, player[timer] - dt);
    if (player.equipped && player.gear.duration) {
      player.gearTime -= dt;
      if (player.gearTime <= 0) {
        player.equipped = false;
        player.shield = 0;
        if (player.gear.flight) {
          player.landingAircraft = true;
          player.vz = Math.min(0, player.vz);
        }
        if (!player.index) updateGearControls(player);
      }
    }
    player.energy = Math.min(100, player.energy + (player.ready ? 13 : 24) * dt);
    if (!player.grapple) {
      const support = supportHeight(player, match.scene.obstacles);
      if (player.z < support) {
        player.z = Math.min(support, player.z + 200 * dt);
        player.vz = 0;
      } else if (player.z > support || player.vz !== 0) {
        player.z = Math.max(support, player.z + player.vz * dt);
        player.vz = player.z > support ? player.vz - 900 * dt : 0;
      }
      if (player.landingAircraft && player.z === support) {
        player.landingAircraft = false;
        if (!player.index) combatFeedback(`${player.gear.name} landed. Back on foot!`);
      }
    }
  }
  const [first, second] = match.players;
  if (first.grapple) advanceGrapple(first, dt);
  else humanControl(first, second, dt);
  if (!match.result && !match.training) rival(second, first, dt);
  if (match.trampoline && !match.result) {
    for (const player of match.players) {
      if (player.z || player.vz) continue;
      const bounce = trampolineBounce(match.trampoline, player);
      if (bounce > 1) {
        launchJump(player, bounce);
        showGearEffect(match.trampoline.owner, match.trampoline, 'trampoline');
      }
    }
  }
}

function polygon(color, ...points) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(points[0], points[1]);
  for (let index = 2; index < points.length; index += 2) ctx.lineTo(points[index], points[index + 1]);
  ctx.closePath();
  ctx.fill();
}

function cloud(color, x, y, size) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.bezierCurveTo(x - size * .08, y - size * .2, x + size * .16, y - size * .35, x + size * .28, y - size * .22);
  ctx.bezierCurveTo(x + size * .38, y - size * .7, x + size * .75, y - size * .48, x + size * .78, y - size * .25);
  ctx.bezierCurveTo(x + size * 1.13, y - size * .36, x + size * 1.16, y + size * .09, x + size * .9, y + size * .07);
  ctx.closePath();
  ctx.fill();
}

function landscape(time) {
  const { habitat, weather, biome } = match.scene;
  const [top, bottom, ridge, ground, accent] = palettes[biome];
  const gradient = ctx.createLinearGradient(0, 0, 0, height);
  gradient.addColorStop(0, top);
  gradient.addColorStop(1, bottom);
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, width, height);
  const ocean = habitat === 'ocean';
  const sky = habitat === 'sky';
  if (biome === 'Rocky ledge') {
    const scale = Math.max(width / skyArt.naturalWidth, height / skyArt.naturalHeight);
    const artWidth = skyArt.naturalWidth * scale;
    const artHeight = skyArt.naturalHeight * scale;
    ctx.drawImage(skyArt, (width - artWidth) * (.35 + .3 * match.camera / extent), (height - artHeight) * .43, artWidth, artHeight);
  } else if (sky) {
    const storm = biome === 'Thunderheads';
    for (let i = 0; i < width / 220 + 2; i++) {
      const x = i * 220 - ((match.camera * .12 + time * 9) % 220);
      const y = 114 + i * 47 % 74;
      if (storm) polygon('#eed0ffb0', x + 105, y - 9, x + 80, y + 30, x + 100, y + 30,
        x + 86, y + 62, x + 124, y + 20, x + 105, y + 20, x + 122, y - 9);
      cloud(storm ? '#46415f' : '#fffcdf95', x, y, storm ? 215 : 158);
      cloud(storm ? '#675f81' : '#ffffff90', x + 24, y - 18, 122);
    }
  } else if (!ocean) {
    ctx.fillStyle = `${accent}44`;
    ctx.beginPath(); ctx.arc(width * .74, 111, 82, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fff0b9';
    ctx.beginPath(); ctx.arc(width * .74, 111, 68, 0, Math.PI * 2); ctx.fill();
    for (let i = 0; i < width / 180 + 1; i++) {
      const x = i * 192 - ((match.camera * .08 + time * 6) % 192);
      const y = 62 + i * 43 % 89;
      polygon('#fff3d550', x, y, x + 39, y - 9, x + 62, y - 24, x + 109, y - 24, x + 127, y - 8, x + 177, y, x + 99, y + 8);
    }
  } else if (biome !== 'Deep trench') {
    for (let i = 0; i < width / 143 + 1; i++) {
      const x = i * 143 - match.camera * .1 % 143;
      polygon('#a0ebd024', x, 0, x + 29, 0, x + 157, 259, x + 134, 213);
    }
  }
  const ridges = sky ? [[ground, .36, 287, 23]] : [[ridge, .19, 194, 48], [ground, .36, 252, 40]];
  for (const [color, depth, base, amplitude] of ridges) {
    const offset = match.camera * depth;
    const points = [0, height];
    for (let x = 0; x <= width + 46; x += 46) {
      const y = base + amplitude * Math.sin((x + offset) / 136) + 18 * Math.sin((x + offset) / 52);
      points.push(x, y);
    }
    polygon(color, ...points, width, height);
  }
  for (let i = 0; i < width / 109 + 2; i++) {
    const index = Math.floor(match.camera * .7 / 109) + i;
    const x = i * 109 - (match.camera * .7 % 109);
    const h = 19 + index * 47 % 62;
    const y = 253 + index * 19 % 27;
    if (biome === 'City') {
      polygon('#46566b', x, y, x, y - h, x + 36, y - h, x + 36, y);
      ctx.fillStyle = '#edc88480';
      for (let floor = y - h + 9; floor < y - 5; floor += 13) ctx.fillRect(x + 7, floor, 22, 3);
    } else if (biome === 'Desert') {
      const stem = y - h * .64;
      polygon('#516749', x, y, x, stem + 4, x + 6, stem, x + 12, stem + 4, x + 12, y);
      polygon('#516749', x + 2, y - 12, x - 12, y - 17, x - 12, y - 31, x - 6, y - 33, x - 6, y - 22, x + 2, y - 20);
      polygon('#6b7b53', x + 10, y - 16, x + 23, y - 22, x + 23, y - 39, x + 17, y - 40, x + 17, y - 25, x + 10, y - 24);
    } else if (biome === 'Plains') {
      for (let tuft = 0; tuft < 3; tuft++) {
        const blade = x + tuft * 15;
        polygon(accent, blade - 4, y, blade - 12, y - 14, blade, y - 6, blade + 7, y - 24, blade + 6, y);
      }
    } else if (biome === 'Coral reef') {
      ctx.lineCap = 'round';
      ctx.strokeStyle = ['#e9978d', '#9d8dcc', '#e9af7a'][index % 3];
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(x, y); ctx.lineTo(x + 8, y - h * .72);
      ctx.moveTo(x + 4, y - h * .36); ctx.lineTo(x - 12, y - h * .56); ctx.lineTo(x - 15, y - h * .83);
      ctx.moveTo(x + 4, y - h * .3); ctx.lineTo(x + 24, y - h * .48); ctx.lineTo(x + 28, y - h * .77);
      ctx.stroke();
    } else if (biome === 'Kelp forest') {
      for (let stem = 0; stem < 3; stem++) {
        const root = x + stem * 28;
        const tip = y - h - 35 - stem * 10;
        const sway = Math.sin(time * 1.4 + index + stem) * 9;
        ctx.fillStyle = stem % 2 ? '#76ab70' : '#4e8d75';
        ctx.beginPath(); ctx.moveTo(root, y);
        ctx.bezierCurveTo(root - 27, y - 32, root + sway + 23, tip + 24, root + sway, tip);
        ctx.bezierCurveTo(root + sway + 4, tip + 24, root - 10, y - 37, root + 6, y);
        ctx.fill();
      }
    } else if (biome === 'Deep trench') {
      polygon(ridge, x - 28, y + 21, x - 8, y - h * 1.6, x + 10, y - h * 1.24, x + 35, y + 14);
      ctx.fillStyle = '#b39dff';
      for (let dot = 0; dot < 3; dot++) ctx.fillRect(x + dot * 4, y - h * .85 + dot * 8, 3, 3);
    } else if (biome === 'Open sea') {
      const school = x + Math.sin(time + index) * 15;
      for (let fish = 0; fish < 3; fish++) {
        const fx = school + fish * 18;
        const fy = y - h - fish * 8;
        polygon('#a3d7ec99', fx, fy, fx + 12, fy - 4, fx + 17, fy, fx + 12, fy + 4, fx, fy, fx - 5, fy + 4, fx - 5, fy - 4);
      }
    } else if (biome === 'Cloud islands') {
      const island = y - 35 - h * .5;
      polygon('#566587', x - 28, island, x + 16, island - 8, x + 54, island, x + 25, island + 31, x + 8, island + 45);
      polygon('#86b795', x - 28, island, x - 9, island - 10, x + 25, island - 12, x + 54, island, x + 17, island + 6);
    } else if (biome === 'Thunderheads') {
      cloud('#4b4d6c', x - 18, y - h * .56, 121);
    } else if (biome === 'Rocky ledge') {
      polygon('#2d4053', x - 34, y + 27, x + 1, y - h + 4, x + 29, y - h - 11, x + 42, y - h + 2, x + 64, y + 28);
      polygon('#956e70', x + 1, y - h + 4, x + 29, y - h - 11, x + 42, y - h + 2, x + 34, y - h + 18);
      polygon('#526674', x - 15, y + 22, x + 24, y - h + 10, x + 28, y - h + 32, x + 21, y + 20);
    } else if (biome === 'Forest' || biome === 'Treetops') {
      const crown = biome === 'Treetops' ? y - h - 27 : y - h;
      polygon('#493f3e', x - 3, y, x - 2, crown + 17, x + 5, crown + 14, x + 8, y);
      polygon(ground, x - 33, crown + 37, x - 17, crown + 16, x - 7, crown + 16, x, crown,
        x + 14, crown + 11, x + 33, crown + 31, x + 18, crown + 41, x - 18, crown + 43);
      polygon(ridge, x - 22, crown + 27, x, crown, x + 14, crown + 11, x + 20, crown + 21, x - 3, crown + 17);
    }
  }
  const floor = ctx.createLinearGradient(0, 253, 0, height);
  floor.addColorStop(0, `${ground}50`);
  floor.addColorStop(1, '#121e31');
  ctx.fillStyle = floor;
  ctx.fillRect(0, 253, width, height - 253);
  ctx.lineCap = 'round';
  ctx.strokeStyle = `${accent}44`;
  ctx.lineWidth = 2;
  for (let i = 0; i < width / 57 + 2; i++) {
    const index = Math.floor(match.camera / 57) + i;
    const x = i * 57 - (match.camera % 57);
    const y = 268 + (index * 37 % 150);
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + 9 + index % 32, y - 1); ctx.stroke();
  }
  if (weather.name !== 'Clear skies') {
    ctx.strokeStyle = '#ffffff60';
    for (let i = 0; i < 28; i++) {
      const rain = ['Rainy', 'Stormy'].includes(weather.name);
      const x = (i * 127 + time * (rain ? 60 : 95)) % width;
      const y = (i * 67 + (rain ? time * 280 : 0)) % height;
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + (rain ? -8 : 22), y + (rain ? 19 : 0)); ctx.stroke();
    }
  }
}

function drawGear(player, x, y, scale) {
  const column = player.gear.mythic ? 5 : tierFor(player.level) - 1;
  const row = habitats[match.habitat].spriteRow;
  ctx.drawImage(gearArt, column * gearSpriteWidth, row * gearSpriteHeight, gearSpriteWidth, gearSpriteHeight,
    x, y, gearSpriteWidth * scale, gearSpriteHeight * scale);
}

function drawTrampoline({ x, y, owner }) {
  const screenX = x - match.camera;
  ctx.fillStyle = '#ffd08055';
  ctx.beginPath();
  ctx.ellipse(screenX, y, trampolineFootprint.x, trampolineFootprint.y, 0, 0, Math.PI * 2);
  ctx.fill();
  drawGear(owner, screenX - gearSpriteWidth, y - 48, 2);
}

const ringHeight = rock => rock.y - rock.height - 19;

function drawRock(rock, highlighted) {
  const x = rock.x - match.camera;
  const { y, halfWidth: w, halfDepth: d, height: h } = rock;
  if (x + w < 0 || x - w > width) return;
  const top = y - h;
  polygon('#15243899', x - w - 14, y + 10, x - w + 7, y + d + 5, x + w + 16, y + d + 5, x + w + 8, y - 4);
  polygon('#45536d', x - w, y + d, x - w, top + 8, x + w - 6, top + 4, x + w, y + d - 6);
  polygon('#627893', x - w, y + d, x - w, top + 8, x - 12, top - 4, x - 7, y + d - 3);
  polygon('#a7b4c4', x - w, top + 8, x - w + 9, top - 8, x + w - 12, top - 10, x + w - 6, top + 4, x - 9, top + 11);
  polygon('#36445f', x + 8, y + d - 3, x + 17, top + 5, x + 24, top + 5, x + 21, y + d - 5);
  const ringY = ringHeight(rock);
  ctx.fillStyle = '#39435a';
  ctx.fillRect(x - 4, ringY + 7, 8, 15);
  if (highlighted) {
    ctx.fillStyle = '#ffcf7866';
    ctx.beginPath(); ctx.arc(x, ringY, 16, 0, Math.PI * 2); ctx.fill();
  }
  ctx.fillStyle = '#172335';
  ctx.strokeStyle = highlighted ? '#fff3bb' : '#e9af55';
  ctx.lineWidth = 4;
  ctx.beginPath(); ctx.arc(x, ringY, 9, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
}

function drawGrapple(player) {
  const { anchor } = player.grapple;
  ctx.strokeStyle = '#ffdd9a';
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(player.x - match.camera + player.facing * 24, player.y - player.z - 53);
  ctx.lineTo(anchor.x - match.camera, ringHeight(anchor)); ctx.stroke();
}

function drawGearEffect(player) {
  const effect = player.gearEffect;
  if (!effect) return;
  const progress = (performance.now() - effect.start) / 650;
  if (progress >= 1) {
    player.gearEffect = null;
    return;
  }
  const x = effect.x - match.camera;
  const y = effect.y;
  const endX = lerp(x, effect.endX - match.camera, Math.min(1, progress * 3));
  const endY = lerp(y, effect.endY, Math.min(1, progress * 3));
  ctx.save();
  ctx.globalAlpha = Math.min(1, (1 - progress) * 3);
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  if (effect.kind === 'trampoline' || effect.kind === 'board') {
    ctx.strokeStyle = effect.kind === 'board' ? '#fff1aa' : '#80edff';
    ctx.beginPath(); ctx.ellipse(effect.endX - match.camera, effect.endY + 45, 10 + progress * 40, 4 + progress * 15, 0, 0, Math.PI * 2); ctx.stroke();
  } else if (['lasso', 'rod', 'hook'].includes(effect.kind)) {
    ctx.strokeStyle = effect.kind === 'rod' ? '#bdebf4' : '#ffd080';
    ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo((x + endX) / 2, Math.min(y, endY) - 35, endX, endY); ctx.stroke();
    ctx.beginPath(); ctx.ellipse(endX, endY, 8 + 5 * Math.sin(progress * Math.PI), 12, 0, 0, Math.PI * 2); ctx.stroke();
  } else if (effect.kind === 'net') {
    ctx.strokeStyle = '#9bfff1';
    ctx.beginPath(); ctx.ellipse(endX, endY, 22, 16, 0, 0, Math.PI * 2); ctx.stroke();
    for (let i = -1; i <= 1; i++) {
      ctx.beginPath(); ctx.moveTo(endX - 18, endY + i * 7); ctx.lineTo(endX + 18, endY + i * 7); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(endX + i * 10, endY - 13); ctx.lineTo(endX + i * 10, endY + 13); ctx.stroke();
    }
  } else if (effect.kind === 'storm') {
    ctx.strokeStyle = '#fff19a'; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(lerp(x, endX, .35), lerp(y, endY, .35) - 18);
    ctx.lineTo(lerp(x, endX, .55), lerp(y, endY, .55) + 10); ctx.lineTo(endX, endY); ctx.stroke();
  } else {
    const water = effect.kind === 'trident';
    ctx.strokeStyle = water ? '#8efff0' : '#ffd080';
    ctx.lineWidth = water ? 4 : 7;
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(endX, endY); ctx.stroke();
    ctx.fillStyle = water ? '#c1fff4' : '#fff1ad';
    ctx.beginPath(); ctx.arc(endX, endY, 7 + 7 * Math.sin(progress * Math.PI), 0, Math.PI * 2); ctx.fill();
    if (water) {
      ctx.strokeStyle = '#8efff0';
      ctx.beginPath(); ctx.arc(endX, endY, 12 + progress * 16, 0, Math.PI * 2); ctx.stroke();
    }
  }
  ctx.restore();
}

function drawSwimmer(player, time) {
  const { moving, gear } = player;
  const phase = time * (moving ? 9 : 3);
  const kick = Math.sin(phase) * (moving ? 1 : .3);
  const stroke = Math.sin(phase / 2) * (moving ? 1 : .3);
  ctx.save();
  ctx.translate(0, -55);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  const limb = (color, width, ...points) => {
    ctx.beginPath();
    ctx.moveTo(points[0], points[1]);
    for (let i = 2; i < points.length; i += 2) ctx.lineTo(points[i], points[i + 1]);
    ctx.strokeStyle = '#262334';
    ctx.lineWidth = width + 4;
    ctx.stroke();
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.stroke();
  };
  const shape = (color, ...points) => {
    ctx.beginPath();
    ctx.moveTo(points[0], points[1]);
    for (let i = 2; i < points.length; i += 2) ctx.lineTo(points[i], points[i + 1]);
    ctx.closePath();
    ctx.fillStyle = color;
    ctx.strokeStyle = '#262334';
    ctx.lineWidth = 3;
    ctx.fill();
    ctx.stroke();
  };

  limb('#382d40', 9, -18, -4, -40, -8 + kick * 7, -62, -10 + kick * 14);
  limb('#ca8d6b', 6, 8, -9, 25 - stroke * 8, -20 - stroke * 8, 51 - stroke * 10, -15 - stroke * 14);
  shape('#df653f', -18, -9, -38, -20, -48, -16, -32, -11, -42, -7, -20, -4);
  shape('#d46d4a', -24, -12, 4, -16, 20, -8, 18, 5, 5, 12, -24, 9, -30, 2);
  shape('#345268', -18, -16, 0, -18, 4, -8, -16, -5);
  shape('#57859c', -24, 6, -6, 5, -4, 12, -21, 14);
  limb('#382d40', 10, -18, 7, -40, 8 - kick * 7, -62, 10 - kick * 14);
  shape('#bd7957', 22, -15, 33, -21, 46, -17, 50, -6, 45, 4, 31, 5, 23, -3);
  shape('#f6ca7c', 19, -20, 27, -29, 43, -30, 51, -22, 59, -19, 53, -15, 28, -16);
  limb('#d46d4a', 9, 7, -5, 22 + stroke * 5, 4 + stroke * 7);
  const handX = gear ? 62 + stroke * 3 : 53 + stroke * 10;
  const handY = gear ? 7 + stroke * 6 : 1 + stroke * 16;
  if (gear) {
    const scale = player.equipped ? 1.35 : 1;
    const gripY = gear.ride !== undefined ? 20 : 26;
    ctx.save();
    ctx.shadowBlur = 0;
    drawGear(player, handX - 7 * scale, handY - gripY * scale, scale);
    ctx.restore();
  }
  limb('#ca8d6b', 7, 22 + stroke * 5, 4 + stroke * 7, handX, handY);
  ctx.fillStyle = '#262334';
  ctx.beginPath(); ctx.arc(43, -11, 1.8, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

function drawOnFoot(player, time) {
  const { column, row } = player.sprite;
  const part = (x, y, w, h) => ctx.drawImage(sprites, column * spriteWidth + x, row * spriteHeight + y, w, h,
    x - spriteWidth / 2, y - 102, w, h);
  const rotatePart = (x, y, w, h, pivotX, pivotY, angle) => {
    ctx.save();
    ctx.translate(pivotX - spriteWidth / 2, pivotY - 102);
    ctx.rotate(angle);
    ctx.translate(spriteWidth / 2 - pivotX, 102 - pivotY);
    part(x, y, w, h);
    ctx.restore();
  };
  const habitat = match.scene.habitat;
  const animal = player.side === 'animal';

  if (animal && habitat === 'sky') {
    const flap = Math.sin(time * (player.moving ? 11 : 6)) * (player.moving ? .35 : .18);
    part(64, 42, 12, 22);
    rotatePart(0, 0, 76, 64, 76, 64, flap);
    part(76, 0, 68, 64);
    part(0, 64, spriteWidth, 46);
  } else if (animal && habitat === 'ocean') {
    const phase = time * (player.moving ? 9 : 4);
    const amplitude = player.moving ? 9 : 4;
    for (let x = 0; x < 96; x += 4) {
      const bend = Math.round(Math.sin(phase - x * .035) * amplitude * ((96 - x) / 96) ** 2);
      ctx.drawImage(sprites, column * spriteWidth + x, row * spriteHeight, 4, spriteHeight,
        x - spriteWidth / 2, -102 + bend, 4, spriteHeight);
    }
    part(96, 0, 48, spriteHeight);
  } else if (!animal && habitat === 'ocean') {
    drawSwimmer(player, time);
  } else if (player.moving && player.z <= supportHeight(player, match.scene.obstacles)) {
    const stride = Math.sin(player.step) * .32;
    part(35, 68, 70, 20);
    rotatePart(0, 70, 72, 40, 54, 70, stride);
    rotatePart(72, 70, 72, 40, 90, 70, -stride);
    part(0, 0, spriteWidth, 70);
  } else {
    part(0, 0, spriteWidth, spriteHeight);
  }
}

function drawFighter(player, time) {
  const x = player.x - match.camera;
  const margin = player.side === 'human' && match.scene.habitat === 'ocean' && player.gear ? 120 : 90;
  if (x < -margin || x > width + margin) return;
  const vehicle = player.equipped || player.landingAircraft ? player.gear : null;
  const riding = vehicle?.ride !== undefined;
  const floating = player.side === 'animal' && match.scene.habitat !== 'land';
  const swimming = match.scene.habitat === 'ocean' && !riding;
  const lift = riding ? 0 : floating ? (match.scene.habitat === 'sky' ? 24 : 8) + 5 * Math.sin(time * 5)
    : swimming ? 4 + 2 * Math.sin(time * 4) : player.moving ? Math.abs(Math.sin(player.step)) * 5 : 0;
  const y = player.y - player.z - lift;
  const color = player.index ? '#ffba99' : '#e0f59c';
  const attackProgress = player.swing ? player.swing / .20 : 0;
  if (player.moving && (player.gear?.bonus || riding)) {
    ctx.strokeStyle = match.habitat === 'ocean' && riding ? '#a4e2d7aa' : '#ffe7a199';
    ctx.lineWidth = 3;
    for (let i = 0; i < 3; i++) {
      const trail = x - player.facing * (38 + i * 11);
      ctx.beginPath(); ctx.moveTo(trail, y - 10 - i * 7); ctx.lineTo(trail - player.facing * 12, y - 10 - i * 7); ctx.stroke();
    }
  }
  ctx.fillStyle = '#111b2d70';
  ctx.beginPath(); ctx.ellipse(x, player.y + 3, 37, 8, 0, 0, Math.PI * 2); ctx.fill();
  ctx.save();
  ctx.translate(x + player.facing * Math.sin(Math.PI * attackProgress) * 12, y);
  ctx.scale(player.facing, 1);
  if (vehicle?.flight) {
    const pitch = player.equipped && player.z < vehicle.flight ? -.12 : clamp(-player.vz / 1800, -.16, .16);
    ctx.rotate(pitch);
  } else if (swimming) ctx.rotate(Math.sin(time * 4) * .025);
  else if (!riding) ctx.rotate(player.moving ? Math.sin(player.step) * .06 : floating ? Math.sin(time * 5) * .045 : 0);
  if (player.windup || player.hit || player.shield) {
    ctx.shadowColor = player.windup ? '#ffd97a' : player.hit ? '#fff2be' : color;
    ctx.shadowBlur = player.windup ? 25 : 12;
  }
  if (riding) {
    ctx.drawImage(rides, vehicle.ride * spriteWidth, habitats[match.habitat].spriteRow * spriteHeight, spriteWidth, spriteHeight,
      -spriteWidth / 2, -102, spriteWidth, spriteHeight);
  } else {
    drawOnFoot(player, time);
  }
  ctx.shadowBlur = 0;
  if (player.gear && !riding && !(player.gear.bounce && match.trampoline) && !(player.side === 'human' && swimming)) {
    drawGear(player, 27, -58, player.equipped ? 1.35 : 1);
  }
  if (player.swing) {
    ctx.globalAlpha = attackProgress;
    ctx.strokeStyle = '#ffe7a1';
    ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(26, -75); ctx.quadraticCurveTo(133, -72, 62, -31); ctx.stroke();
  }
  ctx.restore();
  if (player.hit) {
    polygon('#ffe6a0', x - 11, y - 65, x, y - 60, x + 13, y - 69, x + 7, y - 56, x + 14, y - 46, x, y - 51, x - 10, y - 44, x - 5, y - 57);
  }
  const label = player.windup ? '!' : player.index ? 'RIVAL' : 'YOU';
  const badgeY = Math.max(13, y - 113);
  ctx.font = '900 14px system-ui';
  const badgeWidth = ctx.measureText(label).width + 18;
  ctx.fillStyle = player.windup ? '#ffe09a' : '#172335ec';
  ctx.beginPath(); ctx.roundRect(x - badgeWidth / 2, badgeY - 10, badgeWidth, 21, 7); ctx.fill();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = player.windup ? '#222035' : color;
  ctx.fillText(label, x, badgeY);
}

function coach(player, opponent, anchor) {
  const close = canStrike(player, opponent, player.range, true);
  let tip;
  if (match.training) {
    const lessons = {
      move: '1 / 5: Move with the left stick or arrow keys.',
      jump: '2 / 5: Press Space or tap Jump.',
      boost: '3 / 5: Move while holding Shift or Boost.',
      attack: '4 / 5: Get close to the practice rival and hit with F or Attack.',
      gear: '5 / 5: Use the Lasso! Press E or tap Lasso while near the rival.',
    };
    tip = match.result ? 'Great job! Choose Back to menu to start an adventure.' : lessons[match.lesson];
  } else if (match.result) tip = !match.won ? 'Try again. When you see ! above the rival, jump or move away.'
    : match.finale ? `Play Endless for more battles at Level ${maxLevel}, or go back to the menu.`
      : match.endless ? 'Choose Next round to keep battling.' : 'Nice work! Choose Next stage to keep exploring.';
  else if (match.feedback && match.time < match.feedback.until) tip = match.feedback.text;
  else if (opponent.windup) tip = `${opponent.special ? `${opponent.gear.name} incoming` : 'Incoming'}! Jump or step away, then attack.`;
  else if (anchor) tip = 'Gold ring in reach! Press E or tap Grappling hook.';
  else if (player.gear?.ride !== undefined && !player.gearUsed) tip = `Press E or tap Board ${player.gear.name}.`;
  else if (terrainHeight(match.scene.obstacles, player.x + player.facing * 18, player.y) > player.z) {
    tip = player.equipped && player.gear.flight ? 'Use Jump to climb over the rock.' : 'Jump over the rock or go around it.';
  }
  else if (close) tip = 'In range! Tap or hold Attack (F on keyboard).';
  else if (Math.abs(player.x - opponent.x) <= player.range * 21) {
    tip = Math.abs(player.y - opponent.y) > 54 ? 'Move up or down to line up with your rival.' : 'Wait until you are level with your rival, then attack.';
  }
  else tip = `Move ${player.x < opponent.x ? 'right' : 'left'} to find your rival.`;
  if ($('objective').textContent !== tip) $('objective').textContent = tip;
}

function render(time) {
  const [first, second] = match.players;
  ctx.resetTransform();
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.setTransform(pixelScale, 0, 0, pixelScale, (canvas.width - width * pixelScale) / 2, (canvas.height - height * pixelScale) / 2);
  ctx.save();
  ctx.beginPath(); ctx.rect(0, 0, width, height); ctx.clip();
  match.camera = clamp(first.x - width * .36, 0, extent - width);
  landscape(time);
  const anchor = first.gear?.grapple ? first.grapple?.anchor ?? grappleTarget(first, match.scene.obstacles) : null;
  for (const rock of match.scene.obstacles) drawRock(rock, rock === anchor);
  if (match.trampoline) drawTrampoline(match.trampoline);
  if (first.grapple) drawGrapple(first);
  for (const player of [...match.players].sort((a, b) => a.y - b.y)) {
    drawGearEffect(player);
    drawFighter(player, time);
    player.hud.health.max = player.maxHp + player.shield;
    player.hud.health.value = player.hp + player.shield;
    player.hud.energy.value = player.energy;
    const gearTimer = player.equipped && player.gear.duration ? ` · Item active for ${Math.ceil(player.gearTime)}s` : '';
    const detail = `${player.hp}/${player.maxHp} HP${player.shield ? ` + ${player.shield} shield` : ''} · ${player.damage} damage · ${player.range} ft${gearTimer}`;
    if (player.hud.detail.textContent !== detail) player.hud.detail.textContent = detail;
  }
  if (second.x - match.camera > width || second.x - match.camera < 0) {
    const right = second.x > first.x;
    const x = right ? width - 125 : 12;
    ctx.fillStyle = '#172335ed';
    ctx.beginPath(); ctx.roundRect(x, 145, 113, 35, 8); ctx.fill();
    ctx.fillStyle = '#ffe2a0';
    ctx.font = '900 20px system-ui';
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'center';
    ctx.fillText(right ? 'RIVAL →' : '← RIVAL', x + 56, 163);
  }
  ctx.restore();
  coach(first, second, anchor);
}

let previous = performance.now();
function frame(now) {
  const dt = Math.min((now - previous) / 1000, .035);
  previous = now;
  if (match) {
    if (!match.paused && !match.result) {
      update(dt);
      match.time += dt;
    }
    render(match.time);
  }
  requestAnimationFrame(frame);
}

updateProgress();
requestAnimationFrame(frame);

if ('serviceWorker' in navigator) {
  let hadController = Boolean(navigator.serviceWorker.controller);
  let acceptingUpdate = false;
  let registration;
  const ready = () => {
    if (navigator.serviceWorker.controller) {
      hadController = true;
      show('offline', 'Ready to play offline on this device.');
    }
  };
  const promptForUpdate = () => {
    if (updatePending) return;
    updatePending = true;
    $('update-prompt').hidden = false;
    show('update-notice', 'A game update is ready. Return to Menu to update.');
  };
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (hadController) {
      if (acceptingUpdate) {
        window.location.reload();
      } else {
        promptForUpdate();
      }
    } else {
      hadController = true;
      ready();
    }
  });
  $('update-game').addEventListener('click', () => {
    if (!registration?.waiting) {
      window.location.reload();
      return;
    }
    acceptingUpdate = true;
    registration.waiting.postMessage({ type: 'SKIP_WAITING' });
    $('update-status').textContent = 'Updating game…';
    window.setTimeout(() => {
      if (acceptingUpdate) {
        acceptingUpdate = false;
        $('update-status').textContent = 'Update did not finish. Please try again.';
      }
    }, 10000);
  });
  navigator.serviceWorker.register('./sw.js', { updateViaCache: 'none' }).then(workerRegistration => {
    registration = workerRegistration;
    ready();
    const watchInstallation = () => {
      const installing = registration.installing;
      if (!installing) return;
      installing.addEventListener('statechange', () => {
        if (installing.state === 'installed' && navigator.serviceWorker.controller) promptForUpdate();
      });
    };
    registration.addEventListener('updatefound', watchInstallation);
    watchInstallation();
    if (registration.waiting && navigator.serviceWorker.controller) promptForUpdate();
    const checkForUpdates = () => {
      if (!navigator.onLine) return;
      registration.update().catch(error => console.warn('Could not check for game updates.', error));
    };
    window.addEventListener('online', checkForUpdates);
    document.addEventListener('visibilitychange', () => { if (!document.hidden) checkForUpdates(); });
    checkForUpdates();
  }).catch(error => {
    console.warn('Offline setup failed.', error);
    show('offline', 'Offline setup failed. Open the game over HTTPS or localhost and try again.');
  });
} else {
  show('offline', 'Offline play requires HTTPS or localhost and a browser that supports service workers.');
}

let installPrompt;
window.addEventListener('beforeinstallprompt', event => {
  event.preventDefault();
  installPrompt = event;
  $('install').hidden = false;
});
$('install').addEventListener('click', async () => {
  const prompt = installPrompt;
  installPrompt = undefined;
  $('install').hidden = true;
  try { await prompt.prompt(); }
  catch (error) {
    console.warn('Install prompt failed.', error);
    show('offline', 'Unable to open the install prompt. Try the Install option in your browser menu.');
  }
});
window.addEventListener('appinstalled', () => { $('install').hidden = true; installPrompt = undefined; });