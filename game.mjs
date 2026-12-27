import { character, levelFor, rewardFor, stage } from './rules.mjs';

const $ = id => document.getElementById(id);
const canvas = $('world');
const ctx = canvas.getContext('2d');
const width = canvas.width;
const height = canvas.height;
const storageKey = 'animals-vs-humans:progress:1';
const bindings = [
  { up: 'KeyW', down: 'KeyS', left: 'KeyA', right: 'KeyD', jump: 'Space', boost: 'ShiftLeft', attack: 'KeyF', gear: 'KeyE' },
  { up: 'ArrowUp', down: 'ArrowDown', left: 'ArrowLeft', right: 'ArrowRight', jump: 'Slash', boost: 'ShiftRight', attack: 'Period', gear: 'Comma' },
];
const controls = [
  ['up', '↑', 'Up'], ['left', '←', 'Left'], ['down', '↓', 'Down'], ['right', '→', 'Right'],
  ['jump', 'Jump'], ['boost', 'Boost'], ['attack', 'Attack'], ['gear', 'Gear'],
];
const pressed = new Set();
const pointers = new Map();
const palettes = {
  land: ['#81beb1', '#d3e3b2', '#478168', '#254c3b', '#c5dd71'],
  sky: ['#518bc0', '#bce4e9', '#547690', '#344c63', '#f6d797'],
  ocean: ['#419eac', '#b1efe5', '#256b89', '#184f68', '#f4ac8d'],
};
const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
let progress = { animal: 0, human: 0 };
let match;

function show(id, text) {
  $(id).textContent = text;
  $(id).hidden = !text;
}

try {
  const saved = JSON.parse(localStorage.getItem(storageKey));
  if (saved !== null) {
    if (![saved.animal, saved.human].every(xp => Number.isSafeInteger(xp) && xp >= 0)) throw new Error('Invalid saved XP');
    progress = saved;
  }
} catch (error) {
  console.warn('Could not read saved progress.', error);
  show('storage-notice', 'Saved XP could not be read. Your adventure starts with no XP.');
}

function updateProgress() {
  $('progress').textContent = `Animal: Lv ${levelFor(progress.animal)} · ${progress.animal} XP | Human: Lv ${levelFor(progress.human)} · ${progress.human} XP`;
}

function fighter(side, level, x, index) {
  const stats = character(side, match.scene.habitat, level);
  return { ...stats, maxHp: stats.hp, x, y: 293, z: 0, vz: 0, energy: 100, ready: 0, windup: 0,
    hit: 0, swing: 0, shield: 0, equipped: false, gearUsed: false, gearTime: 0, index };
}

function action(player, name) {
  return pressed.has(bindings[player.index][name]) || [...pointers.values()].some(input => input.player === player.index && input.name === name);
}

function clearInput() {
  pressed.clear();
  for (const { button } of pointers.values()) button.classList.remove('active');
  pointers.clear();
}

function setPaused(paused) {
  if (!match || match.result) return;
  match.paused = paused;
  clearInput();
  $('pause').textContent = paused ? 'Resume' : 'Pause';
  show('announcement', paused ? 'Paused' : '');
}

function buildControls() {
  const count = match.duel ? 2 : 1;
  $('controls').classList.toggle('dual', match.duel);
  $('controls').replaceChildren(...match.players.slice(0, count).map(player => {
    const pad = document.createElement('div');
    pad.className = 'pad';
    const directions = document.createElement('div');
    directions.className = 'dpad';
    pad.append(directions);
    controls.forEach(([name, label, accessible], index) => {
      if (name === 'gear' && !player.gear) return;
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = name === 'gear' ? player.gear.name : label;
      button.setAttribute('aria-label', `Player ${player.index + 1}: ${accessible ?? button.textContent}`);
      button.addEventListener('pointerdown', event => {
        event.preventDefault();
        if (match.paused || match.result) return;
        button.setPointerCapture(event.pointerId);
        pointers.set(event.pointerId, { player: player.index, name, button });
        button.classList.add('active');
      });
      button.addEventListener('lostpointercapture', event => {
        pointers.delete(event.pointerId);
        if (![...pointers.values()].some(input => input.button === button)) button.classList.remove('active');
      });
      button.addEventListener('click', event => {
        if (event.detail || match.paused || match.result) return;
        const opponent = match.players[1 - player.index];
        if (name === 'attack') attack(player, opponent);
        else if (name === 'gear') useGear(player, opponent);
        else if (name === 'jump') jump(player);
        else if (name === 'boost') player.assistedBoost = .3;
        else move(player, name === 'right' ? 1 : name === 'left' ? -1 : 0, name === 'down' ? 1 : name === 'up' ? -1 : 0, false, .15);
      });
      (index < 4 ? directions : pad).append(button);
    });
    return pad;
  }));
}

function buildHud() {
  $('hud').replaceChildren(...match.players.map(player => {
    const card = document.createElement('div');
    card.className = 'fighter';
    card.innerHTML = '<strong></strong><small></small><div class="meters"><label>HP <progress class="health"></progress></label><label>Stamina <progress class="energy" max="100"></progress></label></div>';
    card.querySelector('strong').textContent = `${player.icon} ${player.name} · Lv ${player.level}`;
    const [health, energy] = card.querySelectorAll('progress');
    player.hud = { detail: card.querySelector('small'), health, energy };
    return card;
  }));
}

function startRound(round) {
  match.round = round;
  match.scene = stage(match.start, round);
  match.extent = match.duel ? width : 2040;
  match.camera = 0;
  match.result = '';
  match.paused = false;
  const other = match.side === 'human' ? 'animal' : 'human';
  const level = match.duel ? Math.max(levelFor(progress.animal), levelFor(progress.human)) : levelFor(progress[match.side]);
  match.players = [fighter(match.side, level, 155, 0), fighter(other, level, match.duel ? 800 : 1180, 1)];
  const { biome, weather, habitat } = match.scene;
  $('location').textContent = `${biome} · ${weather.name} · ${habitat}${match.duel ? ' duel' : ` · Stage ${round + 1}`}`;
  $('pause').disabled = false;
  $('pause').textContent = 'Pause';
  $('next').hidden = true;
  show('announcement', '');
  clearInput();
  buildHud();
  buildControls();
  const first = 'P1: WASD move · Space jump · Left Shift boost · F attack · E gear';
  const second = 'P2: Arrows move · / jump · Right Shift boost · . attack · , gear';
  $('keys').textContent = match.duel ? `${first} | ${second}` : `${first} | Follow the arrow to find your rival.`;
  $('pause').focus();
}

function start(duel) {
  match = { duel, side: $('side').value, start: $('habitat').value };
  $('lobby').hidden = true;
  $('match').hidden = false;
  startRound(0);
}

function finish(winner, loser) {
  const won = winner.index === 0;
  match.result = match.duel ? `Player ${winner.index + 1} wins!` : won ? `Stage clear! +${rewardFor(loser.level)} XP` : 'Your rival won this round!';
  match.won = won;
  if (won && !match.duel) {
    progress[match.side] += rewardFor(loser.level);
    try {
      localStorage.setItem(storageKey, JSON.stringify(progress));
      show('storage-notice', '');
    } catch (error) {
      console.warn('Could not save progress.', error);
      show('storage-notice', 'XP could not be saved. It will last only until you close or reload this page.');
    }
    updateProgress();
  }
  clearInput();
  show('announcement', match.result);
  $('pause').disabled = true;
  $('next').hidden = false;
  $('next').textContent = match.duel ? 'Rematch' : won ? 'Next stage' : 'Try again';
  $('next').focus();
}

$('setup').addEventListener('submit', event => { event.preventDefault(); start(false); });
$('duel').addEventListener('click', () => start(true));
$('next').addEventListener('click', () => startRound(match.round + Number(!match.duel && match.won)));
$('pause').addEventListener('click', () => setPaused(!match.paused));
$('leave').addEventListener('click', () => {
  clearInput();
  match = undefined;
  $('match').hidden = true;
  $('lobby').hidden = false;
  $('side').focus();
});
window.addEventListener('keydown', event => {
  if (!match || event.ctrlKey || event.altKey || event.metaKey) return;
  if (event.code === 'Escape' && !event.repeat) {
    event.preventDefault();
    setPaused(!match.paused);
  }
  const count = match.duel ? 2 : 1;
  if (!match.paused && !match.result && bindings.slice(0, count).some(keys => Object.values(keys).includes(event.code))) {
    event.preventDefault();
    pressed.add(event.code);
  }
});
window.addEventListener('keyup', event => pressed.delete(event.code));
window.addEventListener('blur', () => setPaused(true));
document.addEventListener('visibilitychange', () => { if (document.hidden) setPaused(true); });

function jump(player) {
  if (player.z === 0 && player.energy >= 12) {
    player.vz = 340 * (player.equipped ? player.gear.jump ?? 1 : 1);
    player.energy -= 12;
  }
}

function strike(player, opponent, damage, range) {
  player.swing = .20;
  if (Math.abs(player.x - opponent.x) > range * 21 || Math.abs(player.y - opponent.y) > 54 || Math.abs(player.z - opponent.z) > 48) return;
  const absorbed = Math.min(opponent.shield, damage);
  opponent.shield -= absorbed;
  opponent.hp = Math.max(0, opponent.hp - (damage - absorbed));
  opponent.hit = .25;
  if (!opponent.hp) finish(player, opponent);
}

function attack(player, opponent) {
  if (player.ready > 0 || player.energy < 9) return;
  player.ready = .68;
  player.energy -= 9;
  strike(player, opponent, player.damage, player.range);
}

function useGear(player, opponent) {
  const gear = player.gear;
  if (!gear) return;
  if (gear.speed || gear.bonus || gear.jump) {
    if (!player.gearUsed) {
      player.gearUsed = true;
      player.equipped = true;
      player.shield = (gear.hp ?? 0) + (gear.armor ?? 0);
      player.gearTime = gear.duration ?? 0;
      return;
    }
    if (!player.equipped || !gear.damage) return;
  }
  if (player.ready > 0 || player.energy < 18) return;
  player.ready = 1.65;
  player.energy -= 18;
  strike(player, opponent, gear.damage ?? player.damage, gear.range);
}

function move(player, dx, dy, boost, dt) {
  const gear = player.equipped ? player.gear : null;
  const speed = (gear?.speed ?? player.speed) + (gear?.bonus ?? 0);
  const pace = (90 + speed * 2.4) * match.scene.weather.speed * (boost ? 1.65 : 1) * dt / Math.max(1, Math.hypot(dx, dy));
  let x = player.x + dx * pace;
  const y = clamp(player.y + dy * pace * .72, 174, 362);
  const opponent = match.players[1 - player.index];
  if (Math.abs(y - opponent.y) < 32 && Math.abs(player.z - opponent.z) < 48) {
    if (dx > 0 && player.x <= opponent.x) x = Math.min(x, Math.max(player.x, opponent.x - 49));
    if (dx < 0 && player.x >= opponent.x) x = Math.max(x, Math.min(player.x, opponent.x + 49));
  }
  player.x = clamp(x, 42, match.extent - 42);
  player.y = y;
}

function humanControl(player, opponent, dt) {
  const input = name => Number(action(player, name));
  const dx = input('right') - input('left');
  const dy = input('down') - input('up');
  player.assistedBoost = Math.max(0, (player.assistedBoost ?? 0) - dt);
  const boost = (action(player, 'boost') || player.assistedBoost > 0) && player.energy > 5 && (dx || dy);
  if (boost) player.energy -= 36 * dt;
  move(player, dx, dy, boost, dt);
  if (action(player, 'jump')) jump(player);
  if (action(player, 'gear')) useGear(player, opponent);
  if (!match.result && action(player, 'attack')) attack(player, opponent);
}

function rival(player, opponent, dt) {
  const dx = opponent.x - player.x;
  const dy = opponent.y - player.y;
  const distance = Math.abs(dx);
  if (distance > 440) return;
  const gear = player.gear;
  if (gear && !player.gearUsed && (gear.speed || gear.bonus || gear.jump)) useGear(player, opponent);
  if (player.windup > 0) {
    player.windup = Math.max(0, player.windup - dt);
    if (player.windup === 0) {
      if (player.special) useGear(player, opponent);
      else attack(player, opponent);
      player.ready = Math.max(player.ready, 1.05);
    }
    return;
  }
  const special = gear?.range && (!gear.speed || player.equipped) && player.energy >= 18 && distance > player.range * 21;
  const range = (special ? gear.range : player.range) * 21;
  if (distance < range * .92 && Math.abs(dy) < 42 && player.ready === 0) {
    player.special = special;
    player.windup = .64;
    return;
  }
  move(player, distance > Math.min(range * .72, 90) ? Math.sign(dx) * .59 : 0, Math.abs(dy) > 14 ? Math.sign(dy) * .55 : 0, false, dt);
}

function update(dt) {
  for (const player of match.players) {
    for (const timer of ['ready', 'hit', 'swing']) player[timer] = Math.max(0, player[timer] - dt);
    if (player.equipped && player.gear.duration) {
      player.gearTime -= dt;
      if (player.gearTime <= 0) { player.equipped = false; player.shield = 0; }
    }
    player.energy = Math.min(100, player.energy + (player.ready ? 13 : 24) * dt);
    if (player.z > 0 || player.vz > 0) {
      player.z = Math.max(0, player.z + player.vz * dt);
      player.vz = player.z ? player.vz - 900 * dt : 0;
    }
  }
  const [first, second] = match.players;
  humanControl(first, second, dt);
  if (!match.result) {
    if (match.duel) humanControl(second, first, dt);
    else rival(second, first, dt);
  }
  match.camera = clamp(first.x - width * .36, 0, match.extent - width);
}

function landscape(time) {
  const { habitat, weather, biome } = match.scene;
  const [top, bottom, ridge, ground, accent] = palettes[habitat];
  const gradient = ctx.createLinearGradient(0, 0, 0, height);
  gradient.addColorStop(0, top);
  gradient.addColorStop(1, bottom);
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, width, height);
  const offset = match.camera * .27;
  ctx.fillStyle = ridge;
  ctx.beginPath();
  ctx.moveTo(0, height);
  for (let x = 0; x <= width; x += 16) {
    const y = 182 + 42 * Math.sin((x + offset) / 120) + 22 * Math.sin((x + offset) / 48);
    ctx.lineTo(x, y);
  }
  ctx.lineTo(width, height);
  ctx.fill();
  ctx.fillStyle = ground;
  ctx.fillRect(0, 245, width, height - 245);
  ctx.strokeStyle = `${accent}44`;
  ctx.lineWidth = 2;
  ctx.fillStyle = `${accent}88`;
  for (let i = 0; i < 18; i++) {
    const x = i * 82 - (match.camera * .7 % 82);
    const h = 16 + (i * 23 % 61);
    const y = 244 + (i * 37 % 161);
    if (biome === 'City') ctx.fillRect(x, 244 - h, 35, h);
    else if (habitat === 'ocean') {
      ctx.beginPath(); ctx.arc(x, 233 - h, 4 + i % 8, 0, Math.PI * 2); ctx.stroke();
    } else if (habitat === 'sky' && biome === 'Rocky ledge') {
      ctx.beginPath(); ctx.moveTo(x, 244); ctx.lineTo(x + 20, 244 - h); ctx.lineTo(x + 41, 244); ctx.fill();
    } else if (biome === 'Forest' || biome === 'Treetops') {
      ctx.beginPath(); ctx.moveTo(x - 17, 244); ctx.lineTo(x, 244 - h); ctx.lineTo(x + 17, 244); ctx.fill();
    }
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + 21, y); ctx.stroke();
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

function drawFighter(player) {
  const x = player.x - match.camera;
  if (x < -90 || x > width + 90) return;
  const y = player.y - player.z;
  const color = player.index ? '#ffae95' : '#dbf789';
  ctx.fillStyle = '#101c205e';
  ctx.beginPath(); ctx.ellipse(x, player.y + 9, 37, 10, 0, 0, Math.PI * 2); ctx.fill();
  ctx.lineWidth = 4;
  ctx.strokeStyle = player.windup ? '#fff3ac' : color;
  ctx.fillStyle = player.hit ? '#ffdda9' : '#183b49';
  ctx.beginPath(); ctx.arc(x, y - 27, 33, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  if (player.swing || player.windup || player.shield) {
    ctx.globalAlpha = player.shield && !player.swing && !player.windup ? .4 : .9;
    ctx.beginPath(); ctx.arc(x, y - 27, player.windup ? 52 : 45, 0, Math.PI * 2); ctx.stroke();
    ctx.globalAlpha = 1;
  }
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#fff';
  ctx.font = '38px "Segoe UI Emoji", "Apple Color Emoji", sans-serif';
  ctx.fillText(player.icon, x, y - 26);
  ctx.fillStyle = color;
  ctx.font = 'bold 19px system-ui';
  ctx.fillText(player.index ? (match.duel ? 'P2' : 'RIVAL') : 'P1', x, y - 79);
}

function render(time) {
  landscape(time);
  const [first, second] = match.players;
  for (const player of [...match.players].sort((a, b) => a.y - b.y)) {
    drawFighter(player);
    player.hud.health.max = player.maxHp + player.shield;
    player.hud.health.value = player.hp + player.shield;
    player.hud.energy.value = player.energy;
    const gear = player.gear?.name;
    const detail = `${player.hp}/${player.maxHp} HP${player.shield ? ` + ${player.shield} shield` : ''} · ${player.damage} damage · ${player.range} ft${gear ? ` · ${gear}${player.equipped && player.gear.duration ? ` (${Math.ceil(player.gearTime)}s)` : ''}` : ''}`;
    if (player.hud.detail.textContent !== detail) player.hud.detail.textContent = detail;
  }
  if (second.x - match.camera > width || second.x - match.camera < 0) {
    ctx.fillStyle = '#162820';
    ctx.font = 'bold 25px system-ui';
    ctx.textBaseline = 'top';
    ctx.textAlign = second.x > first.x ? 'right' : 'left';
    ctx.fillText(second.x > first.x ? 'RIVAL →' : '← RIVAL', second.x > first.x ? width - 23 : 23, 19);
  }
}

let previous = performance.now();
function frame(now) {
  const dt = Math.min((now - previous) / 1000, .035);
  previous = now;
  if (match) {
    if (!match.paused && !match.result) {
      update(dt);
      match.time = (match.time ?? 0) + dt;
    }
    render(match.time ?? 0);
  }
  requestAnimationFrame(frame);
}

updateProgress();
requestAnimationFrame(frame);

if ('serviceWorker' in navigator) {
  const ready = () => {
    if (navigator.serviceWorker.controller) show('offline', 'Ready to play offline on this device.');
  };
  navigator.serviceWorker.addEventListener('controllerchange', ready);
  navigator.serviceWorker.register('./sw.js').then(ready).catch(error => {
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