// EMBERFALL — the game itself: state machine, the day/night clock, gathering,
// combat, hunger, crafting, wolf nights, and the staged scenes screenshots use.
import {
  VIEW_WIDTH,
  VIEW_HEIGHT,
  DAY_LENGTH_SECONDS,
  NIGHT_LENGTH_SECONDS,
  DAYS_TO_WIN,
  PLAYER_MAX_HEALTH,
  PLAYER_MAX_HUNGER,
  HUNGER_DRAIN_PER_SECOND,
  STARVE_DAMAGE_PER_SECOND,
  HEALTH_REGEN_PER_SECOND,
  CAMPFIRE_HEAL_PER_SECOND,
  AXE_DAMAGE,
  AXE_RANGE,
  AXE_SWING_SECONDS,
  TREE_WOOD_PER_HIT,
  ROCK_STONE_PER_HIT,
  BUSH_BERRIES,
  BUSH_FIBER,
  BERRY_HUNGER,
  COOKED_MEAT_HUNGER,
  RAW_MEAT_HUNGER,
  WOLF_MEAT_DROP,
  WOLVES_PER_NIGHT,
  RECIPES,
} from './config.js';
import { hashSeed, mulberry32, randomInt } from './random.js';
import { createWorld, nearestNode, removeNode, randomSpawnPoint, randomEdgePoint } from './world.js';
import { createInput, isKeyHeld, wasKeyPressed, endFrame } from './input.js';
import {
  createAudio,
  playChop,
  playPickup,
  playCraft,
  playHurt,
  playWolfBite,
  playEat,
  playWolfHowl,
  playVictory,
} from './audio.js';
import {
  createPlayer,
  movePlayer,
  createWolf,
  updateWolf,
  damageWolf,
} from './entities.js';
import {
  createBuildings,
  recipeById,
  canAfford,
  missingFor,
  payCost,
  placeBuilding,
  cookNearFire,
  litFires,
  spikesOf,
  shelterNear,
} from './crafting.js';
import {
  createCamera,
  updateCamera,
  drawWorld,
  drawHud,
  drawTitleScreen,
  drawEndScreen,
  drawPaused,
  daylightFactor,
} from './render.js';

const DAY_SECONDS = DAY_LENGTH_SECONDS + NIGHT_LENGTH_SECONDS;
const DAY_FRACTION = DAY_LENGTH_SECONDS / DAY_SECONDS;

const canvas = document.getElementById('game');
const context = canvas.getContext('2d');
canvas.width = VIEW_WIDTH;
canvas.height = VIEW_HEIGHT;

const params = new URLSearchParams(window.location.search);
const shotName = params.get('shot');
const seedText = params.get('seed') || 'emberfall-1';
const seed = hashSeed(seedText);

const input = createInput(canvas);
const audio = createAudio();
const camera = createCamera();

function newGame() {
  const random = mulberry32(seed + 101);
  const world = createWorld(seed);
  const spawn = randomSpawnPoint(world, random);
  const state = {
    phase: 'title', // title | playing | paused | gameover | victory
    world,
    player: createPlayer(spawn.x, spawn.y),
    wolves: [],
    buildings: createBuildings(),
    inventory: { wood: 0, stone: 0, berries: 2, fiber: 0, meat: 0, cooked: 0 },
    day: 1,
    timeOfDay: 0.12, // mid-morning of day 1
    isNight: false,
    nightSpawned: 0,
    nightSpawnTimer: 0,
    toasts: [],
    floats: [],
    stats: { wood: 0, stone: 0, eaten: 0, built: 0 },
    objective: 'Gather wood and stone before dark — the night is coming.',
    elapsed: 0,
    wolfId: 0,
    victoryTimer: 0,
    shotMode: shotName !== null,
    cookState: {},
  };
  return state;
}

let state = newGame();

// Read-only handle for automated play-testing: lets a test script watch the
// live game state (player, inventory, wolves) without touching the code.
Object.defineProperty(window, '__emberfall', { get: () => state });
Object.defineProperty(window, '__emberfallCam', { get: () => camera });

function addToast(text) {
  state.toasts.push({ text, life: 3.2 });
  if (state.toasts.length > 3) state.toasts.shift();
}

function addFloat(x, y, text) {
  state.floats.push({ x, y, text, life: 1.4 });
  if (state.floats.length > 12) state.floats.shift();
}

function toastOnce(key, text) {
  if (state[`toast_${key}`]) return;
  state[`toast_${key}`] = true;
  addToast(text);
}

function startPlaying() {
  state.phase = 'playing';
  addToast('Survive 5 nights. Build the Signal Beacon to be rescued.');
}

function restart() {
  state = newGame();
  if (state.shotMode) stageShot(state);
  else startPlaying();
}

function stageShot(st) {
  // Deterministic scenes for screenshots: the clock and the wolves freeze.
  const random = mulberry32(seed + 202);
  if (shotName === 'start') {
    st.phase = 'title';
    return;
  }
  st.phase = 'playing';
  if (shotName === 'day') {
    st.day = 2;
    st.timeOfDay = 0.3;
    st.inventory = { wood: 14, stone: 9, berries: 6, fiber: 5, meat: 2, cooked: 1 };
    st.stats = { wood: 14, stone: 9, eaten: 2, built: 2 };
    placeBuilding(st.buildings, 'campfire', st.player.x + 90, st.player.y + 40);
    placeBuilding(st.buildings, 'spikes', st.player.x - 90, st.player.y + 70);
    const wolf = createWolf(st.player.x + 230, st.player.y - 90, ++st.wolfId);
    st.wolves.push(wolf);
    st.objective = 'Day 2: keep gathering — build the Signal Beacon before Day 6.';
  } else if (shotName === 'night') {
    st.day = 3;
    st.timeOfDay = 0.78;
    st.isNight = true;
    st.inventory = { wood: 22, stone: 12, berries: 4, fiber: 6, meat: 4, cooked: 2 };
    st.stats = { wood: 22, stone: 12, eaten: 5, built: 3 };
    st.player.hasTorch = true;
    placeBuilding(st.buildings, 'campfire', st.player.x + 70, st.player.y + 30);
    placeBuilding(st.buildings, 'spikes', st.player.x - 100, st.player.y + 60);
    placeBuilding(st.buildings, 'shelter', st.player.x - 40, st.player.y - 130);
    const spots = [
      [st.player.x + 300, st.player.y - 160],
      [st.player.x - 320, st.player.y + 40],
      [st.player.x + 180, st.player.y + 220],
    ];
    for (const [x, y] of spots) st.wolves.push(createWolf(x, y, ++st.wolfId));
    st.objective = 'Night 3: stay in the firelight — the wolves are hunting.';
  } else if (shotName === 'build') {
    st.day = 4;
    st.timeOfDay = 0.22;
    st.inventory = { wood: 26, stone: 14, berries: 8, fiber: 7, meat: 2, cooked: 3 };
    st.stats = { wood: 26, stone: 14, eaten: 6, built: 4 };
    placeBuilding(st.buildings, 'campfire', st.player.x + 80, st.player.y + 20);
    placeBuilding(st.buildings, 'shelter', st.player.x - 110, st.player.y - 60);
    placeBuilding(st.buildings, 'spikes', st.player.x - 60, st.player.y + 110);
    placeBuilding(st.buildings, 'spikes', st.player.x + 140, st.player.y - 90);
    placeBuilding(st.buildings, 'beacon', st.player.x + 200, st.player.y + 130);
    const wolf = createWolf(st.player.x + 330, st.player.y + 60, ++st.wolfId);
    st.wolves.push(wolf);
    st.objective = 'Day 4: the beacon stands — gather the last of the wood and light it.';
  } else if (shotName === 'victory') {
    st.phase = 'victory';
    st.day = 6;
    st.timeOfDay = 0.05;
    st.inventory = { wood: 8, stone: 4, berries: 5, fiber: 3, meat: 0, cooked: 2 };
    st.stats = { wood: 58, stone: 31, eaten: 14, built: 6 };
    st.player.kills = 7;
    placeBuilding(st.buildings, 'beacon', st.player.x + 120, st.player.y - 40);
    placeBuilding(st.buildings, 'campfire', st.player.x - 90, st.player.y + 50);
  }
  void random;
}

if (state.shotMode) stageShot(state);

function swingAxe() {
  const player = state.player;
  if (player.swingCooldown > 0) return;
  player.swingCooldown = AXE_SWING_SECONDS;
  player.swingTimer = AXE_SWING_SECONDS;

  // A wolf in reach takes the hit first.
  let nearestWolf = null;
  let nearestDistance = AXE_RANGE + 30;
  for (const wolf of state.wolves) {
    if (wolf.state === 'dying') continue;
    const distance = Math.hypot(wolf.x - player.x, wolf.y - player.y);
    if (distance < nearestDistance) {
      nearestDistance = distance;
      nearestWolf = wolf;
    }
  }
  if (nearestWolf) {
    damageWolf(nearestWolf, AXE_DAMAGE);
    playChop(audio);
    addFloat(nearestWolf.x, nearestWolf.y - 24, `-${AXE_DAMAGE}`);
    if (nearestWolf.state === 'dying') {
      player.kills += 1;
      state.inventory.meat += WOLF_MEAT_DROP;
      addFloat(nearestWolf.x, nearestWolf.y - 40, `+${WOLF_MEAT_DROP} Meat`);
      addToast('Wolf down! Take its meat to the fire to cook it.');
    }
    return;
  }

  const found = nearestNode(state.world, player.x, player.y, AXE_RANGE);
  if (!found) return;
  const { node, kind } = found;
  if (kind === 'tree') {
    node.hitsLeft -= 1;
    state.inventory.wood += TREE_WOOD_PER_HIT;
    state.stats.wood += TREE_WOOD_PER_HIT;
    addFloat(node.x, node.y - 30, `+${TREE_WOOD_PER_HIT} Wood`);
    playChop(audio);
    if (node.hitsLeft <= 0) removeNode(state.world, 'tree', node);
  } else if (kind === 'rock') {
    node.hitsLeft -= 1;
    state.inventory.stone += ROCK_STONE_PER_HIT;
    state.stats.stone += ROCK_STONE_PER_HIT;
    addFloat(node.x, node.y - 30, `+${ROCK_STONE_PER_HIT} Stone`);
    playChop(audio);
    if (node.hitsLeft <= 0) removeNode(state.world, 'rock', node);
  } else if (kind === 'bush') {
    node.berriesLeft = 0;
    state.inventory.berries += BUSH_BERRIES;
    state.inventory.fiber += BUSH_FIBER;
    addFloat(node.x, node.y - 30, `+${BUSH_BERRIES} Berries  +${BUSH_FIBER} Fiber`);
    playPickup(audio);
  }
}

function eatFood() {
  const player = state.player;
  const inv = state.inventory;
  if (inv.berries > 0) {
    inv.berries -= 1;
    player.hunger = Math.min(PLAYER_MAX_HUNGER, player.hunger + BERRY_HUNGER);
    state.stats.eaten += 1;
    playEat(audio);
    addFloat(player.x, player.y - 30, `+${BERRY_HUNGER} Hunger`);
  } else if (inv.cooked > 0) {
    inv.cooked -= 1;
    player.hunger = Math.min(PLAYER_MAX_HUNGER, player.hunger + COOKED_MEAT_HUNGER);
    state.stats.eaten += 1;
    playEat(audio);
    addFloat(player.x, player.y - 30, `+${COOKED_MEAT_HUNGER} Hunger`);
  } else if (inv.meat > 0) {
    inv.meat -= 1;
    player.hunger = Math.min(PLAYER_MAX_HUNGER, player.hunger + RAW_MEAT_HUNGER);
    state.stats.eaten += 1;
    playEat(audio);
    addToast('Raw meat barely helps — cook it at a campfire.');
  } else {
    addToast('Nothing to eat! Pick berries from the bushes.');
  }
}

function tryBuild(recipeId) {
  const recipe = recipeById(recipeId);
  if (!recipe) return;
  if (!canAfford(state.inventory, recipe)) {
    addToast(`Need ${missingFor(state.inventory, recipe).join(', ')} for ${recipe.name}.`);
    return;
  }
  const player = state.player;
  const mouseWorldX = input.mouseX + camera.x;
  const mouseWorldY = input.mouseY + camera.y;
  const mouseDistance = Math.hypot(mouseWorldX - player.x, mouseWorldY - player.y);
  let bx;
  let by;
  if (mouseDistance < 170 && mouseDistance > 10) {
    bx = mouseWorldX;
    by = mouseWorldY;
  } else {
    bx = player.x + player.facingX * 64;
    by = player.y + player.facingY * 64;
  }
  bx = Math.max(40, Math.min(2400 - 40, bx));
  by = Math.max(40, Math.min(1800 - 40, by));
  payCost(state.inventory, recipe);
  placeBuilding(state.buildings, recipeId, bx, by);
  state.stats.built += 1;
  playCraft(audio);
  if (recipeId === 'campfire') {
    addToast('Campfire lit! Its light keeps wolves away.');
    state.objective = 'Warmth and light. Cook meat near the fire (it cooks itself).';
  } else if (recipeId === 'beacon') {
    addToast('Signal Beacon raised! Light it at dawn of Day 6 — or now, if it is Day 6.');
    checkVictory();
  } else if (recipeId === 'torch') {
    player.hasTorch = true;
    addToast('Torch in hand. The night feels a little smaller.');
  } else {
    addToast(`${recipe.name} built.`);
  }
}

function checkVictory() {
  const hasBeacon = state.buildings.some((b) => b.id === 'beacon');
  if (hasBeacon && state.day >= DAYS_TO_WIN + 1) {
    state.phase = 'victory';
    playVictory(audio);
  }
}

function spawnNightWolves(delta) {
  const cap = WOLVES_PER_NIGHT + Math.floor((state.day - 1) / 2);
  if (state.nightSpawned >= cap) return;
  state.nightSpawnTimer -= delta;
  if (state.nightSpawnTimer > 0) return;
  state.nightSpawnTimer = 5;
  const random = mulberry32(seed + state.day * 1000 + state.nightSpawned * 77 + Math.floor(state.elapsed));
  const point = randomEdgePoint(random, 60);
  state.wolves.push(createWolf(point.x, point.y, ++state.wolfId));
  state.nightSpawned += 1;
  if (state.nightSpawned === 1) {
    playWolfHowl(audio);
    addToast('Howls in the dark — wolves are coming!');
  }
}

function updatePlaying(delta) {
  const player = state.player;
  state.elapsed += delta;

  // Clock
  if (!state.shotMode) {
    state.timeOfDay += delta / DAY_SECONDS;
    if (state.timeOfDay >= 1) {
      state.timeOfDay -= 1;
      state.day += 1;
      state.isNight = false;
      state.nightSpawned = 0;
      // Berries regrow each dawn.
      for (const bush of state.world.bushes) bush.berriesLeft = 1;
      // Wolves left from the night flee at dawn.
      for (const wolf of state.wolves) wolf.state = 'flee';
      if (state.day === DAYS_TO_WIN + 1) {
        const hasBeacon = state.buildings.some((b) => b.id === 'beacon');
        if (hasBeacon) {
          state.phase = 'victory';
          playVictory(audio);
          return;
        }
        addToast('Dawn of Day 6 — light the Signal Beacon to be rescued!');
        state.objective = 'Light the Signal Beacon (5) — the rescue ship is waiting!';
      } else {
        addToast(`Day ${state.day} — the island wakes. Gather while the sun is up.`);
        state.objective = `Day ${state.day}: gather and build. Night falls soon — be ready.`;
      }
    }
    const wasNight = state.isNight;
    state.isNight = state.timeOfDay >= DAY_FRACTION;
    if (state.isNight && !wasNight) {
      addToast('Night falls. Stay near firelight — wolves hunt in the dark.');
      state.objective = `Night ${state.day}: stay in the firelight. Wolves are hunting.`;
      state.nightSpawnTimer = 2;
    }
  }

  // Movement
  let dx = 0;
  let dy = 0;
  if (isKeyHeld(input, 'w', 'arrowup')) dy -= 1;
  if (isKeyHeld(input, 's', 'arrowdown')) dy += 1;
  if (isKeyHeld(input, 'a', 'arrowleft')) dx -= 1;
  if (isKeyHeld(input, 'd', 'arrowright')) dx += 1;
  movePlayer(player, dx, dy, delta, state.world, state.buildings);

  // Aim at the mouse
  const aimX = input.mouseX + camera.x - player.x;
  const aimY = input.mouseY + camera.y - player.y;
  if (Math.hypot(aimX, aimY) > 4) {
    const length = Math.hypot(aimX, aimY);
    player.facingX = aimX / length;
    player.facingY = aimY / length;
  }

  // Axe
  player.swingCooldown = Math.max(0, player.swingCooldown - delta);
  player.swingTimer = Math.max(0, player.swingTimer - delta);
  player.hurtTimer = Math.max(0, player.hurtTimer - delta);
  if (input.clicked || wasKeyPressed(input, ' ')) swingAxe();

  // Eat / build keys
  if (wasKeyPressed(input, 'f')) eatFood();
  for (const recipe of RECIPES) {
    if (wasKeyPressed(input, recipe.key)) tryBuild(recipe.id);
  }
  if (wasKeyPressed(input, 'p', 'escape')) {
    state.phase = 'paused';
  }

  // Hunger and health
  player.hunger = Math.max(0, player.hunger - HUNGER_DRAIN_PER_SECOND * delta);
  if (player.hunger <= 0) {
    player.health -= STARVE_DAMAGE_PER_SECOND * delta;
    toastOnce('starving', 'You are starving! Eat berries or cooked meat (F).');
  } else if (player.hunger > 30) {
    player.health = Math.min(PLAYER_MAX_HEALTH, player.health + HEALTH_REGEN_PER_SECOND * delta);
  }
  const nearFire = litFires(state.buildings).some(
    (fire) => Math.hypot(fire.x - player.x, fire.y - player.y) < 150,
  );
  if (nearFire) {
    player.health = Math.min(PLAYER_MAX_HEALTH, player.health + CAMPFIRE_HEAL_PER_SECOND * delta);
  }
  if (shelterNear(state.buildings, player)) {
    player.health = Math.min(PLAYER_MAX_HEALTH, player.health + 1.0 * delta);
  }
  if (player.health <= 0) {
    player.health = 0;
    state.phase = 'gameover';
    return;
  }

  // Cook meat near fire (frozen in staged screenshot scenes)
  if (!state.shotMode && cookNearFire(state.inventory, state.buildings, player, delta, state.cookState)) {
    addFloat(player.x, player.y - 30, '+1 Cooked Meat');
  }

  // Wolves (frozen in staged screenshot scenes, so a shot renders the same twice)
  if (state.isNight && !state.shotMode) spawnNightWolves(delta);
  const fires = litFires(state.buildings);
  const spikes = spikesOf(state.buildings);
  for (const wolf of state.wolves) {
    if (state.shotMode) break;
    const damage = updateWolf(wolf, delta, player, fires, spikes);
    if (damage > 0) {
      player.health -= damage;
      player.hurtTimer = 0.4;
      playWolfBite(audio);
      addFloat(player.x, player.y - 30, `-${damage}`);
      if (player.health <= 0) {
        player.health = 0;
        state.phase = 'gameover';
        return;
      }
    }
    if (wolf.growlTimer <= 0 && wolf.state === 'hunt') {
      wolf.growlTimer = 6 + Math.random() * 6;
      playWolfHowl(audio);
    }
  }
  // Remove the dead and the fled.
  state.wolves = state.wolves.filter((wolf) => {
    if (wolf.state === 'dying' && wolf.deathTimer <= 0) return false;
    if (wolf.state === 'flee' && Math.hypot(wolf.x - player.x, wolf.y - player.y) > 900) return false;
    return true;
  });

  // Toasts and floats
  for (const toast of state.toasts) toast.life -= delta;
  state.toasts = state.toasts.filter((toast) => toast.life > 0);
  for (const float of state.floats) {
    float.life -= delta * 0.7;
    float.y -= delta * 34;
  }
  state.floats = state.floats.filter((float) => float.life > 0);

  updateCamera(camera, player.x, player.y);
}

let lastTime = performance.now();

function frame(now) {
  const delta = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;

  if (state.phase === 'title') {
    if (input.clicked || wasKeyPressed(input, 'enter', ' ')) startPlaying();
    updateCamera(camera, state.player.x, state.player.y);
  } else if (state.phase === 'playing') {
    updatePlaying(delta);
  } else if (state.phase === 'paused') {
    if (wasKeyPressed(input, 'p', 'escape') || input.clicked) state.phase = 'playing';
  } else if (state.phase === 'gameover' || state.phase === 'victory') {
    if (wasKeyPressed(input, 'r') || input.clicked) restart();
  }

  // Draw
  context.clearRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
  drawWorld(context, camera, state.world, state, state.elapsed);
  if (state.phase === 'playing' || state.phase === 'paused') {
    drawHud(context, state);
  }
  if (state.phase === 'title') drawTitleScreen(context, state);
  if (state.phase === 'paused') drawPaused(context);
  if (state.phase === 'gameover' || state.phase === 'victory') drawEndScreen(context, state);

  // Screen-reader status line
  const status = document.getElementById('status');
  if (status) {
    status.textContent = `${state.phase}. Day ${state.day}. Health ${Math.ceil(state.player.health)}, hunger ${Math.ceil(state.player.hunger)}.`;
  }

  endFrame(input);
  requestAnimationFrame(frame);
}

updateCamera(camera, state.player.x, state.player.y);
requestAnimationFrame(frame);
