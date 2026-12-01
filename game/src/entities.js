// EMBERFALL — the survivor and the wolves. The player moves, swings the axe,
// eats and builds; wolves hunt at night and shy away from firelight.
import {
  PLAYER_RADIUS,
  PLAYER_SPEED,
  PLAYER_MAX_HEALTH,
  PLAYER_MAX_HUNGER,
  WOLF_HEALTH,
  WOLF_SPEED,
  WOLF_DAMAGE,
  WOLF_ATTACK_SECONDS,
  WOLF_FIRE_AVOID_RADIUS,
  WORLD_WIDTH,
  WORLD_HEIGHT,
} from './config.js';

export function createPlayer(x, y) {
  return {
    x,
    y,
    radius: PLAYER_RADIUS,
    facingX: 1,
    facingY: 0,
    health: PLAYER_MAX_HEALTH,
    hunger: PLAYER_MAX_HUNGER,
    swingTimer: 0,
    swingCooldown: 0,
    hurtTimer: 0,
    walkCycle: 0,
    moving: false,
    hasTorch: false,
    kills: 0,
  };
}

export function movePlayer(player, dx, dy, delta, world, buildings) {
  const length = Math.hypot(dx, dy);
  if (length < 0.01) {
    player.moving = false;
    return;
  }
  player.moving = true;
  player.walkCycle += delta * 10;
  const stepX = (dx / length) * PLAYER_SPEED * delta;
  const stepY = (dy / length) * PLAYER_SPEED * delta;
  player.facingX = dx / length;
  player.facingY = dy / length;
  const nextX = player.x + stepX;
  const nextY = player.y + stepY;
  if (!collides(nextX, player.y, player.radius, world, buildings)) player.x = nextX;
  if (!collides(player.x, nextY, player.radius, world, buildings)) player.y = nextY;
  player.x = Math.max(player.radius + 8, Math.min(WORLD_WIDTH - player.radius - 8, player.x));
  player.y = Math.max(player.radius + 8, Math.min(WORLD_HEIGHT - player.radius - 8, player.y));
}

function collides(x, y, radius, world, buildings) {
  const hitCircle = (cx, cy, cr) => Math.hypot(cx - x, cy - y) < cr + radius;
  for (const tree of world.trees) if (hitCircle(tree.x, tree.y, tree.radius * 0.55)) return true;
  for (const rock of world.rocks) if (hitCircle(rock.x, rock.y, rock.radius * 0.7)) return true;
  for (const building of buildings) {
    if (building.id === 'campfire' || building.id === 'beacon') {
      if (hitCircle(building.x, building.y, 18)) return true;
    }
    if (building.id === 'shelter') {
      if (Math.abs(building.x - x) < 52 && Math.abs(building.y - y) < 34) return true;
    }
  }
  return false;
}

export function createWolf(x, y, id) {
  return {
    id,
    x,
    y,
    radius: 15,
    health: WOLF_HEALTH,
    state: 'hunt', // hunt | flee | dying
    attackTimer: 0,
    hurtTimer: 0,
    deathTimer: 0,
    runCycle: Math.random() * 6,
    growlTimer: 2 + Math.random() * 4,
  };
}

export function updateWolf(wolf, delta, player, litFires, spikes) {
  if (wolf.state === 'dying') {
    wolf.deathTimer -= delta;
    return;
  }
  wolf.hurtTimer = Math.max(0, wolf.hurtTimer - delta);
  wolf.attackTimer = Math.max(0, wolf.attackTimer - delta);
  wolf.growlTimer -= delta;

  // Firelight drives wolves back: they circle outside the glow instead.
  const nearestFire = nearestLitFire(wolf, litFires);
  const fireDistance = nearestFire ? Math.hypot(nearestFire.x - wolf.x, nearestFire.y - wolf.y) : Infinity;
  if (fireDistance < WOLF_FIRE_AVOID_RADIUS) {
    wolf.state = 'flee';
  } else if (wolf.state === 'flee' && fireDistance > WOLF_FIRE_AVOID_RADIUS + 60) {
    wolf.state = 'hunt';
  }

  const targetX = wolf.state === 'flee' ? wolf.x + (wolf.x - nearestFire.x) : player.x;
  const targetY = wolf.state === 'flee' ? wolf.y + (wolf.y - nearestFire.y) : player.y;
  const dx = targetX - wolf.x;
  const dy = targetY - wolf.y;
  const distance = Math.hypot(dx, dy);
  const speed = wolf.state === 'flee' ? WOLF_SPEED * 0.8 : WOLF_SPEED;
  if (distance > 1) {
    wolf.x += (dx / distance) * speed * delta;
    wolf.y += (dy / distance) * speed * delta;
    wolf.runCycle += delta * 11;
  }

  // Spikes wound wolves that run through them.
  for (const spike of spikes) {
    if (Math.hypot(spike.x - wolf.x, spike.y - wolf.y) < 34 && spike.hitsLeft > 0) {
      spike.hitsLeft -= 1;
      wolf.health -= 26;
      wolf.hurtTimer = 0.25;
      if (wolf.health <= 0) {
        wolf.state = 'dying';
        wolf.deathTimer = 0.6;
      }
    }
  }

  // Bite when close to the player.
  const playerDistance = Math.hypot(player.x - wolf.x, player.y - wolf.y);
  if (wolf.state === 'hunt' && playerDistance < player.radius + wolf.radius + 6 && wolf.attackTimer <= 0) {
    wolf.attackTimer = WOLF_ATTACK_SECONDS;
    return WOLF_DAMAGE;
  }
  return 0;
}

function nearestLitFire(wolf, litFires) {
  let best = null;
  let bestDistance = Infinity;
  for (const fire of litFires) {
    const distance = Math.hypot(fire.x - wolf.x, fire.y - wolf.y);
    if (distance < bestDistance) {
      bestDistance = distance;
      best = fire;
    }
  }
  return best;
}

export function damageWolf(wolf, amount) {
  wolf.health -= amount;
  wolf.hurtTimer = 0.22;
  if (wolf.health <= 0 && wolf.state !== 'dying') {
    wolf.state = 'dying';
    wolf.deathTimer = 0.6;
  }
}
