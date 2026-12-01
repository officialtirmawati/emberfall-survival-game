// EMBERFALL — everything the eye sees: the island, the survivor, the wolves,
// the firelight of the night, and the HUD that reads health, hunger, the day
// and the pack. All art is drawn on the canvas; the game ships no images.
import {
  VIEW_WIDTH,
  VIEW_HEIGHT,
  WORLD_WIDTH,
  WORLD_HEIGHT,
  GAME_TITLE,
  GAME_SUBTITLE,
  RECIPES,
} from './config.js';

const GRASS_BASE = '#5d8a4a';
const GRASS_DARK = '#4c7440';
const GRASS_LIGHT = '#6f9a55';

let nightVeilCanvas = null;
function getNightVeil() {
  if (!nightVeilCanvas) {
    nightVeilCanvas = document.createElement('canvas');
    nightVeilCanvas.width = VIEW_WIDTH;
    nightVeilCanvas.height = VIEW_HEIGHT;
  }
  return nightVeilCanvas;
}

export function createCamera() {
  return { x: 0, y: 0 };
}

export function updateCamera(camera, focusX, focusY) {
  const targetX = Math.max(0, Math.min(WORLD_WIDTH - VIEW_WIDTH, focusX - VIEW_WIDTH / 2));
  const targetY = Math.max(0, Math.min(WORLD_HEIGHT - VIEW_HEIGHT, focusY - VIEW_HEIGHT / 2));
  camera.x += (targetX - camera.x) * 0.12;
  camera.y += (targetY - camera.y) * 0.12;
}

function skyColor(timeOfDay) {
  // timeOfDay: 0 = dawn, 0.5 = noon, 1 = dusk, then night.
  if (timeOfDay < 0.55) return { r: 135, g: 206, b: 235 };
  if (timeOfDay < 0.62) return { r: 250, g: 183, b: 110 };
  return { r: 16, g: 22, b: 48 };
}

function lerpColor(a, b, t) {
  return {
    r: Math.round(a.r + (b.r - a.r) * t),
    g: Math.round(a.g + (b.g - a.g) * t),
    b: Math.round(a.b + (b.b - a.b) * t),
  };
}

export function daylightFactor(timeOfDay) {
  if (timeOfDay < 0.55) return 1;
  if (timeOfDay < 0.62) return 1 - (timeOfDay - 0.55) / 0.07;
  return 0.12;
}

export function drawWorld(context, camera, world, state, time) {
  const daylight = daylightFactor(state.timeOfDay);
  const sky = skyColor(state.timeOfDay);
  // Ground
  context.fillStyle = GRASS_BASE;
  context.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
  // Grass tufts and shading, deterministic by position.
  context.save();
  context.translate(-camera.x, -camera.y);
  for (let gx = 0; gx < WORLD_WIDTH; gx += 120) {
    for (let gy = 0; gy < WORLD_HEIGHT; gy += 120) {
      const hash = Math.sin(gx * 12.9898 + gy * 78.233) * 43758.5453;
      const shade = hash - Math.floor(hash);
      context.fillStyle = shade > 0.66 ? GRASS_LIGHT : shade > 0.33 ? GRASS_BASE : GRASS_DARK;
      context.globalAlpha = 0.22;
      context.fillRect(gx, gy, 120, 120);
    }
  }
  context.globalAlpha = 1;

  // Ponds
  for (const pond of world.ponds) {
    context.fillStyle = '#3f7fae';
    context.beginPath();
    context.ellipse(pond.x, pond.y, pond.radius, pond.radius * 0.72, 0, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = 'rgba(255,255,255,0.18)';
    context.beginPath();
    context.ellipse(pond.x - pond.radius * 0.25, pond.y - pond.radius * 0.2, pond.radius * 0.45, pond.radius * 0.22, -0.3, 0, Math.PI * 2);
    context.fill();
    context.strokeStyle = '#2c5f85';
    context.lineWidth = 3;
    context.beginPath();
    context.ellipse(pond.x, pond.y, pond.radius, pond.radius * 0.72, 0, 0, Math.PI * 2);
    context.stroke();
  }

  // Flowers
  for (const flower of world.flowers) {
    context.fillStyle = flower.petal;
    context.beginPath();
    context.arc(flower.x, flower.y, 3, 0, Math.PI * 2);
    context.fill();
  }

  // Stumps
  for (const stump of world.stumps) {
    context.fillStyle = '#8a6b46';
    context.beginPath();
    context.arc(stump.x, stump.y, stump.radius, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = '#c9a06b';
    context.beginPath();
    context.arc(stump.x, stump.y, stump.radius * 0.6, 0, Math.PI * 2);
    context.fill();
  }

  // Berry bushes
  for (const bush of world.bushes) {
    context.fillStyle = '#3e6b34';
    context.beginPath();
    context.arc(bush.x, bush.y, bush.radius, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = '#548c44';
    context.beginPath();
    context.arc(bush.x - 5, bush.y - 4, bush.radius * 0.6, 0, Math.PI * 2);
    context.fill();
    if (bush.berriesLeft > 0) {
      context.fillStyle = '#d23b4e';
      for (let i = 0; i < 4; i++) {
        const angle = (i / 4) * Math.PI * 2 + 0.6;
        context.beginPath();
        context.arc(bush.x + Math.cos(angle) * 9, bush.y + Math.sin(angle) * 7, 3.4, 0, Math.PI * 2);
        context.fill();
      }
    }
  }

  // Rocks
  for (const rock of world.rocks) {
    context.fillStyle = '#8d8d94';
    context.beginPath();
    context.arc(rock.x, rock.y, rock.radius, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = '#a9a9b0';
    context.beginPath();
    context.arc(rock.x - 4, rock.y - 5, rock.radius * 0.6, 0, Math.PI * 2);
    context.fill();
    context.strokeStyle = '#6e6e75';
    context.lineWidth = 2;
    context.beginPath();
    context.arc(rock.x, rock.y, rock.radius, 0, Math.PI * 2);
    context.stroke();
  }

  // Buildings (under the trees so roofs read clearly)
  for (const building of state.buildings) {
    drawBuilding(context, building, time);
  }

  // Trees, with a soft shadow and a swaying canopy.
  for (const tree of world.trees) {
    const sway = Math.sin(time * 0.9 + tree.sway) * 2;
    context.fillStyle = 'rgba(0,0,0,0.18)';
    context.beginPath();
    context.ellipse(tree.x + 6, tree.y + tree.radius * 0.7, tree.radius, tree.radius * 0.35, 0, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = '#7a5230';
    context.fillRect(tree.x - 4, tree.y - 2, 8, tree.radius);
    const canopy = tree.kind === 'pine' ? '#2f6b3a' : tree.kind === 'birch' ? '#7fae56' : '#3c7a3f';
    context.fillStyle = canopy;
    context.beginPath();
    context.arc(tree.x + sway, tree.y - tree.radius * 0.7, tree.radius, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = 'rgba(255,255,255,0.14)';
    context.beginPath();
    context.arc(tree.x + sway - 7, tree.y - tree.radius - 5, tree.radius * 0.45, 0, Math.PI * 2);
    context.fill();
    if (tree.kind === 'birch') {
      context.fillStyle = '#e8e2d2';
      context.fillRect(tree.x - 4, tree.y - 2, 8, tree.radius);
      context.fillStyle = '#3a3a3a';
      context.fillRect(tree.x - 4, tree.y + 4, 8, 2);
      context.fillRect(tree.x - 4, tree.y + 12, 8, 2);
    }
  }

  // Wolves
  for (const wolf of state.wolves) {
    drawWolf(context, wolf);
  }

  // The survivor
  drawPlayer(context, state.player, state);

  // Floating pickup text
  for (const float of state.floats) {
    context.globalAlpha = Math.max(0, float.life);
    context.font = 'bold 15px system-ui, sans-serif';
    context.textAlign = 'center';
    context.fillStyle = '#ffffff';
    context.strokeStyle = 'rgba(0,0,0,0.7)';
    context.lineWidth = 3;
    context.strokeText(float.text, float.x, float.y);
    context.fillText(float.text, float.x, float.y);
    context.globalAlpha = 1;
  }

  context.restore();

  // Day / night light: a dark veil with holes of warm light around fires.
  // The veil is painted on its own canvas first: punching the holes there
  // keeps the world underneath intact, so firelight reveals the game
  // instead of erasing it.
  const night = 1 - daylight;
  if (night > 0.02) {
    const veil = getNightVeil();
    const vctx = veil.getContext('2d');
    vctx.clearRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
    vctx.globalCompositeOperation = 'source-over';
    vctx.fillStyle = `rgba(8, 12, 34, ${0.62 * night})`;
    vctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
    const lights = [];
    for (const building of state.buildings) {
      if (building.lit) lights.push({ x: building.x - camera.x, y: building.y - camera.y, r: building.lightRadius });
    }
    if (state.player.hasTorch) {
      lights.push({ x: state.player.x - camera.x, y: state.player.y - camera.y, r: 130 });
    }
    vctx.globalCompositeOperation = 'destination-out';
    for (const light of lights) {
      const gradient = vctx.createRadialGradient(light.x, light.y, 10, light.x, light.y, light.r);
      gradient.addColorStop(0, 'rgba(0,0,0,1)');
      gradient.addColorStop(0.7, 'rgba(0,0,0,0.85)');
      gradient.addColorStop(1, 'rgba(0,0,0,0)');
      vctx.fillStyle = gradient;
      vctx.beginPath();
      vctx.arc(light.x, light.y, light.r, 0, Math.PI * 2);
      vctx.fill();
    }
    context.drawImage(veil, 0, 0);
    // Warm glow re-added over the veil, additive.
    context.save();
    context.globalCompositeOperation = 'lighter';
    for (const light of lights) {
      const gradient = context.createRadialGradient(light.x, light.y, 8, light.x, light.y, light.r * 0.55);
      gradient.addColorStop(0, 'rgba(255,166,66,0.20)');
      gradient.addColorStop(1, 'rgba(255,166,66,0)');
      context.fillStyle = gradient;
      context.beginPath();
      context.arc(light.x, light.y, light.r * 0.55, 0, Math.PI * 2);
      context.fill();
    }
    context.restore();
  }

  // Vignette
  const vignette = context.createRadialGradient(
    VIEW_WIDTH / 2, VIEW_HEIGHT / 2, VIEW_HEIGHT * 0.45,
    VIEW_WIDTH / 2, VIEW_HEIGHT / 2, VIEW_HEIGHT * 0.85,
  );
  vignette.addColorStop(0, 'rgba(0,0,0,0)');
  vignette.addColorStop(1, 'rgba(0,0,0,0.28)');
  context.fillStyle = vignette;
  context.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);

  // Sky tint at dawn/dusk edges
  if (state.timeOfDay >= 0.55 && state.timeOfDay < 0.62) {
    context.fillStyle = `rgba(255,140,60,${0.10 * (1 - (state.timeOfDay - 0.55) / 0.07)})`;
    context.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
  }
  void sky;
}

function drawBuilding(context, building, time) {
  if (building.id === 'campfire' || building.id === 'beacon') {
    const big = building.id === 'beacon';
    // Stone ring
    context.fillStyle = '#8d8d94';
    for (let i = 0; i < 7; i++) {
      const angle = (i / 7) * Math.PI * 2;
      const r = big ? 34 : 24;
      context.beginPath();
      context.arc(building.x + Math.cos(angle) * r, building.y + Math.sin(angle) * r * 0.8, big ? 9 : 7, 0, Math.PI * 2);
      context.fill();
    }
    // Logs
    context.strokeStyle = '#6b4423';
    context.lineWidth = big ? 8 : 6;
    context.beginPath();
    context.moveTo(building.x - 14, building.y + 8);
    context.lineTo(building.x + 14, building.y - 6);
    context.moveTo(building.x + 14, building.y + 8);
    context.lineTo(building.x - 14, building.y - 6);
    context.stroke();
    // Flames
    const flicker = Math.sin(time * 9 + building.x) * 3 + Math.sin(time * 13) * 2;
    const flameHeight = (big ? 46 : 30) + flicker;
    context.fillStyle = '#ff7b24';
    context.beginPath();
    context.moveTo(building.x - 12, building.y + 4);
    context.quadraticCurveTo(building.x - 8, building.y - flameHeight, building.x, building.y - flameHeight - 8);
    context.quadraticCurveTo(building.x + 8, building.y - flameHeight, building.x + 12, building.y + 4);
    context.closePath();
    context.fill();
    context.fillStyle = '#ffd23e';
    context.beginPath();
    context.moveTo(building.x - 6, building.y + 4);
    context.quadraticCurveTo(building.x - 3, building.y - flameHeight * 0.6, building.x, building.y - flameHeight * 0.75);
    context.quadraticCurveTo(building.x + 3, building.y - flameHeight * 0.6, building.x + 6, building.y + 4);
    context.closePath();
    context.fill();
    if (big) {
      // A pillar of light climbs from the beacon: the rescue ship can see it.
      const beam = context.createLinearGradient(building.x, building.y - flameHeight - 260, building.x, building.y);
      beam.addColorStop(0, 'rgba(255,230,150,0)');
      beam.addColorStop(1, 'rgba(255,230,150,0.5)');
      context.fillStyle = beam;
      context.fillRect(building.x - 10, building.y - flameHeight - 260, 20, 260);
      context.font = 'bold 13px system-ui, sans-serif';
      context.textAlign = 'center';
      context.fillStyle = '#fff';
      context.fillText('SIGNAL BEACON', building.x, building.y - flameHeight - 18);
    }
    return;
  }
  if (building.id === 'spikes') {
    context.fillStyle = '#8a6b46';
    for (let i = 0; i < 5; i++) {
      const angle = (i / 5) * Math.PI * 2;
      const sx = building.x + Math.cos(angle) * 14;
      const sy = building.y + Math.sin(angle) * 11;
      context.beginPath();
      context.moveTo(sx - 5, sy + 8);
      context.lineTo(sx, sy - 14);
      context.lineTo(sx + 5, sy + 8);
      context.closePath();
      context.fill();
    }
    return;
  }
  if (building.id === 'shelter') {
    context.fillStyle = '#7a5230';
    context.fillRect(building.x - 46, building.y - 30, 92, 8);
    context.beginPath();
    context.moveTo(building.x - 46, building.y - 30);
    context.lineTo(building.x - 58, building.y + 22);
    context.lineTo(building.x + 58, building.y + 22);
    context.lineTo(building.x + 46, building.y - 30);
    context.closePath();
    context.fillStyle = '#a97e4f';
    context.fill();
    context.fillStyle = '#5d8a4a';
    context.beginPath();
    context.moveTo(building.x - 46, building.y - 30);
    context.lineTo(building.x - 58, building.y + 22);
    context.lineTo(building.x + 58, building.y + 22);
    context.lineTo(building.x + 46, building.y - 30);
    context.closePath();
    context.globalAlpha = 0.45;
    context.fill();
    context.globalAlpha = 1;
    context.fillStyle = '#3e2c18';
    context.fillRect(building.x - 40, building.y + 6, 80, 16);
  }
}

function drawWolf(context, wolf) {
  const bob = Math.sin(wolf.runCycle) * 2;
  context.save();
  context.translate(wolf.x, wolf.y + bob * 0.3);
  if (wolf.state === 'dying') {
    context.globalAlpha = Math.max(0, wolf.deathTimer / 0.6);
    context.rotate(1.2);
  }
  if (wolf.hurtTimer > 0) {
    context.globalAlpha = 0.6;
  }
  // Body
  context.fillStyle = '#5c5a66';
  context.beginPath();
  context.ellipse(0, 0, 20, 11, 0, 0, Math.PI * 2);
  context.fill();
  // Head
  const facing = wolf.x < 640 ? -1 : 1;
  context.fillStyle = '#6a6878';
  context.beginPath();
  context.arc(18 * facing, -4, 9, 0, Math.PI * 2);
  context.fill();
  // Ears
  context.fillStyle = '#4a4854';
  context.beginPath();
  context.moveTo(12 * facing, -11);
  context.lineTo(15 * facing, -19);
  context.lineTo(19 * facing, -10);
  context.closePath();
  context.fill();
  // Snout + eye
  context.fillStyle = '#3d3b47';
  context.beginPath();
  context.arc(26 * facing, -2, 4, 0, Math.PI * 2);
  context.fill();
  context.fillStyle = '#ffcf3f';
  context.beginPath();
  context.arc(19 * facing, -6, 2, 0, Math.PI * 2);
  context.fill();
  // Tail
  context.strokeStyle = '#5c5a66';
  context.lineWidth = 5;
  context.beginPath();
  context.moveTo(-18, -2);
  context.quadraticCurveTo(-28, -8 + bob, -26, 2 + bob);
  context.stroke();
  // Legs
  context.strokeStyle = '#4a4854';
  context.lineWidth = 4;
  for (const lx of [-12, -4, 6, 13]) {
    context.beginPath();
    context.moveTo(lx, 6);
    context.lineTo(lx + Math.sin(wolf.runCycle + lx) * 4, 14);
    context.stroke();
  }
  context.restore();
}

function drawPlayer(context, player, state) {
  const bob = player.moving ? Math.sin(player.walkCycle) * 2 : 0;
  context.save();
  context.translate(player.x, player.y + bob * 0.3);
  if (player.hurtTimer > 0 && Math.floor(player.hurtTimer * 12) % 2 === 0) {
    context.globalAlpha = 0.55;
  }
  // Shadow
  context.fillStyle = 'rgba(0,0,0,0.25)';
  context.beginPath();
  context.ellipse(0, 14, 14, 5, 0, 0, Math.PI * 2);
  context.fill();
  // Legs
  context.fillStyle = '#3b4a6b';
  context.fillRect(-8, 4, 6, 12 + bob);
  context.fillRect(2, 4, 6, 12 - bob);
  // Body: ranger green tunic
  context.fillStyle = '#4e7a3a';
  context.beginPath();
  context.roundRect(-11, -8, 22, 18, 6);
  context.fill();
  // Backpack
  context.fillStyle = '#8a6b46';
  context.beginPath();
  context.roundRect(-16, -6, 7, 14, 3);
  context.fill();
  // Head + hat
  context.fillStyle = '#e8b98a';
  context.beginPath();
  context.arc(0, -16, 9, 0, Math.PI * 2);
  context.fill();
  context.fillStyle = '#6b4423';
  context.beginPath();
  context.ellipse(0, -21, 13, 4, 0, 0, Math.PI * 2);
  context.fill();
  context.fillRect(-7, -30, 14, 8);
  // Axe in hand, swinging
  const swing = player.swingTimer > 0 ? Math.sin((1 - player.swingTimer / 0.34) * Math.PI) * 0.9 : 0;
  const aimAngle = Math.atan2(player.facingY, player.facingX);
  context.save();
  context.translate(10, -2);
  context.rotate(aimAngle + swing);
  context.strokeStyle = '#7a5230';
  context.lineWidth = 3;
  context.beginPath();
  context.moveTo(0, 0);
  context.lineTo(14, 0);
  context.stroke();
  context.fillStyle = '#b9bec9';
  context.beginPath();
  context.moveTo(14, -6);
  context.lineTo(22, 0);
  context.lineTo(14, 6);
  context.closePath();
  context.fill();
  context.restore();
  // Torch glow in hand
  if (state.player.hasTorch) {
    context.fillStyle = '#ff9a3c';
    context.beginPath();
    context.arc(12, 4, 4, 0, Math.PI * 2);
    context.fill();
  }
  context.restore();
}

export function drawHud(context, state) {
  const player = state.player;
  context.save();
  // Top-left: health and hunger
  drawBar(context, 16, 16, 220, 18, player.health / 100, '#e5484d', 'HEALTH');
  drawBar(context, 16, 44, 220, 18, player.hunger / 100, '#f2a541', 'HUNGER');
  // Day dial, top centre
  const dayLength = state.timeOfDay;
  context.fillStyle = 'rgba(10,14,24,0.55)';
  context.beginPath();
  context.roundRect(VIEW_WIDTH / 2 - 120, 12, 240, 44, 10);
  context.fill();
  context.font = 'bold 16px system-ui, sans-serif';
  context.textAlign = 'center';
  context.fillStyle = '#fff';
  const dayLabel = state.phase === 'victory' ? 'RESCUED!' : `DAY ${state.day} / ${5}`;
  context.fillText(dayLabel, VIEW_WIDTH / 2, 32);
  context.font = '13px system-ui, sans-serif';
  context.fillStyle = state.isNight ? '#aab4ff' : '#ffd23e';
  const timeLabel = state.isNight ? 'NIGHT — wolves hunt' : 'DAY — gather and build';
  context.fillText(timeLabel, VIEW_WIDTH / 2, 50);
  // Sun/moon arc, inside the right edge of the day panel
  const arcX = VIEW_WIDTH / 2 + 100;
  const arcY = 34;
  const angle = Math.PI * (1 - dayLength);
  context.strokeStyle = 'rgba(255,255,255,0.35)';
  context.lineWidth = 2;
  context.beginPath();
  context.arc(arcX, arcY + 6, 14, Math.PI, 0);
  context.stroke();
  context.fillStyle = state.isNight ? '#cfd6ff' : '#ffd23e';
  context.beginPath();
  context.arc(arcX + Math.cos(angle) * 14, arcY + 6 - Math.sin(angle) * 14, 6, 0, Math.PI * 2);
  context.fill();

  // Inventory, top-right
  const items = [
    { key: 'wood', label: 'Wood', icon: '🪵' },
    { key: 'stone', label: 'Stone', icon: '🪨' },
    { key: 'berries', label: 'Berries', icon: '🫐' },
    { key: 'fiber', label: 'Fiber', icon: '🌿' },
    { key: 'meat', label: 'Meat', icon: '🍖' },
    { key: 'cooked', label: 'Cooked', icon: '🍗' },
  ];
  let ix = VIEW_WIDTH - 16;
  context.textAlign = 'right';
  for (const item of items) {
    const count = state.inventory[item.key] || 0;
    const width = 78;
    ix -= width + 6;
    context.fillStyle = 'rgba(10,14,24,0.55)';
    context.beginPath();
    context.roundRect(ix, 12, width, 34, 8);
    context.fill();
    context.font = '15px system-ui, sans-serif';
    context.fillStyle = '#fff';
    context.fillText(`${item.icon} ${count}`, ix + width - 8, 35);
    context.font = '9px system-ui, sans-serif';
    context.fillStyle = 'rgba(255,255,255,0.65)';
    context.fillText(item.label.toUpperCase(), ix + width - 8, 24);
  }

  // Crafting bar, bottom
  const barY = VIEW_HEIGHT - 58;
  context.fillStyle = 'rgba(10,14,24,0.62)';
  context.beginPath();
  context.roundRect(16, barY - 8, VIEW_WIDTH - 32, 54, 12);
  context.fill();
  context.font = 'bold 12px system-ui, sans-serif';
  context.textAlign = 'left';
  context.fillStyle = '#ffd23e';
  context.fillText('BUILD  (click or press key)', 30, barY + 8);
  let cx = 30;
  context.font = '12px system-ui, sans-serif';
  for (const recipe of RECIPES) {
    const affordable = Object.entries(recipe.cost).every(
      ([item, amount]) => (state.inventory[item] || 0) >= amount,
    );
    const costText = Object.entries(recipe.cost)
      .map(([item, amount]) => `${amount} ${item}`)
      .join(' + ');
    const label = `[${recipe.key}] ${recipe.name} — ${costText}`;
    const width = context.measureText(label).width + 22;
    context.fillStyle = affordable ? 'rgba(90,160,90,0.85)' : 'rgba(120,120,120,0.55)';
    context.beginPath();
    context.roundRect(cx, barY + 16, width, 24, 7);
    context.fill();
    context.fillStyle = '#fff';
    context.fillText(label, cx + 11, barY + 33);
    cx += width + 8;
  }

  // Eat hint
  context.font = '12px system-ui, sans-serif';
  context.textAlign = 'right';
  context.fillStyle = 'rgba(255,255,255,0.85)';
  context.fillText('F: eat berries/meat   •   WASD move   •   Click: chop / mine / fight   •   P: pause', VIEW_WIDTH - 20, VIEW_HEIGHT - 66);

  // Objective line
  context.textAlign = 'left';
  context.font = 'bold 14px system-ui, sans-serif';
  context.fillStyle = '#fff';
  context.strokeStyle = 'rgba(0,0,0,0.6)';
  context.lineWidth = 3;
  const objective = state.objective;
  context.strokeText(objective, 18, 92);
  context.fillText(objective, 18, 92);

  // Toasts
  context.textAlign = 'center';
  let toastY = 120;
  for (const toast of state.toasts) {
    context.globalAlpha = Math.min(1, toast.life);
    context.font = 'bold 15px system-ui, sans-serif';
    context.fillStyle = 'rgba(10,14,24,0.7)';
    const width = context.measureText(toast.text).width + 28;
    context.beginPath();
    context.roundRect(VIEW_WIDTH / 2 - width / 2, toastY - 18, width, 26, 8);
    context.fill();
    context.fillStyle = '#ffe9a8';
    context.fillText(toast.text, VIEW_WIDTH / 2, toastY);
    context.globalAlpha = 1;
    toastY += 32;
  }
  context.restore();
}

function drawBar(context, x, y, width, height, fraction, color, label) {
  context.fillStyle = 'rgba(10,14,24,0.55)';
  context.beginPath();
  context.roundRect(x, y, width, height, 8);
  context.fill();
  context.fillStyle = color;
  context.beginPath();
  context.roundRect(x + 2, y + 2, Math.max(0, (width - 4) * Math.min(1, Math.max(0, fraction))), height - 4, 6);
  context.fill();
  context.font = 'bold 11px system-ui, sans-serif';
  context.textAlign = 'left';
  context.fillStyle = '#fff';
  context.fillText(`${label} ${Math.ceil(fraction * 100)}`, x + 8, y + 13);
}

export function drawTitleScreen(context, state) {
  context.fillStyle = 'rgba(8, 12, 24, 0.72)';
  context.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
  context.textAlign = 'center';
  context.fillStyle = '#ffd23e';
  context.font = 'bold 64px Georgia, serif';
  context.fillText(GAME_TITLE, VIEW_WIDTH / 2, 190);
  context.fillStyle = '#fff';
  context.font = 'italic 22px Georgia, serif';
  context.fillText(GAME_SUBTITLE, VIEW_WIDTH / 2, 228);
  context.font = '16px system-ui, sans-serif';
  context.fillStyle = '#dfe6f2';
  const lines = [
    'Shipwrecked on a wild island. Five nights stand between you and rescue.',
    'Chop wood, mine stone, pick berries. Build a campfire before dark —',
    'wolves hunt at night, and only firelight keeps them back.',
    'Raise the Signal Beacon and survive to dawn of Day 6 to be rescued.',
  ];
  lines.forEach((line, i) => context.fillText(line, VIEW_WIDTH / 2, 290 + i * 26));
  context.font = 'bold 15px system-ui, sans-serif';
  context.fillStyle = '#ffe9a8';
  context.fillText('WASD / arrows — move      Click — chop, mine, fight      F — eat      1–5 — build      P — pause', VIEW_WIDTH / 2, 430);
  context.fillStyle = '#7ee081';
  context.beginPath();
  context.roundRect(VIEW_WIDTH / 2 - 190, 470, 380, 52, 12);
  context.fill();
  context.fillStyle = '#0c2412';
  context.font = 'bold 18px system-ui, sans-serif';
  context.fillText('CLICK OR PRESS ENTER TO BEGIN', VIEW_WIDTH / 2, 503);
  context.font = '13px system-ui, sans-serif';
  context.fillStyle = 'rgba(255,255,255,0.6)';
  context.fillText('A complete survival game: gather, craft, build, and outlast the night.', VIEW_WIDTH / 2, 560);
}

export function drawEndScreen(context, state) {
  const won = state.phase === 'victory';
  context.fillStyle = won ? 'rgba(10, 30, 18, 0.78)' : 'rgba(24, 8, 10, 0.78)';
  context.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
  context.textAlign = 'center';
  context.fillStyle = won ? '#7ee081' : '#ff6b6b';
  context.font = 'bold 56px Georgia, serif';
  context.fillText(won ? 'RESCUED!' : 'THE ISLAND CLAIMS YOU', VIEW_WIDTH / 2, 220);
  context.fillStyle = '#fff';
  context.font = '20px Georgia, serif';
  context.fillText(
    won
      ? 'The beacon burned bright and the rescue ship found you at dawn.'
      : 'The long night was too much. The island keeps its secrets — for now.',
    VIEW_WIDTH / 2,
    264,
  );
  context.font = '16px system-ui, sans-serif';
  context.fillStyle = '#dfe6f2';
  const stats = [
    `Days survived: ${state.day}`,
    `Wolves defeated: ${state.player.kills}`,
    `Wood gathered: ${state.stats.wood}   •   Stone gathered: ${state.stats.stone}   •   Food eaten: ${state.stats.eaten}`,
    `Built: ${state.stats.built} structures`,
  ];
  stats.forEach((line, i) => context.fillText(line, VIEW_WIDTH / 2, 330 + i * 28));
  context.fillStyle = '#7ee081';
  context.beginPath();
  context.roundRect(VIEW_WIDTH / 2 - 130, 470, 260, 52, 12);
  context.fill();
  context.fillStyle = '#0c2412';
  context.font = 'bold 20px system-ui, sans-serif';
  context.fillText('PLAY AGAIN  (R)', VIEW_WIDTH / 2, 503);
}

export function drawPaused(context) {
  context.fillStyle = 'rgba(8, 12, 24, 0.6)';
  context.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
  context.textAlign = 'center';
  context.fillStyle = '#fff';
  context.font = 'bold 44px Georgia, serif';
  context.fillText('PAUSED', VIEW_WIDTH / 2, VIEW_HEIGHT / 2 - 10);
  context.font = '16px system-ui, sans-serif';
  context.fillText('Press P to keep surviving', VIEW_WIDTH / 2, VIEW_HEIGHT / 2 + 28);
}
