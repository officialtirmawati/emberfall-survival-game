// EMBERFALL — crafting and building. Recipes turn gathered wood, stone,
// berries and fiber into campfires, spikes, shelters, torches and the beacon
// that calls the rescue ship.
import { RECIPES } from './config.js';

export function createBuildings() {
  return [];
}

export function recipeById(id) {
  return RECIPES.find((recipe) => recipe.id === id);
}

export function canAfford(inventory, recipe) {
  return Object.entries(recipe.cost).every(([item, amount]) => (inventory[item] || 0) >= amount);
}

export function missingFor(inventory, recipe) {
  return Object.entries(recipe.cost)
    .filter(([item, amount]) => (inventory[item] || 0) < amount)
    .map(([item, amount]) => `${amount - (inventory[item] || 0)} more ${item}`);
}

export function payCost(inventory, recipe) {
  for (const [item, amount] of Object.entries(recipe.cost)) {
    inventory[item] -= amount;
  }
}

export function placeBuilding(buildings, recipeId, x, y) {
  const building = {
    id: recipeId,
    x,
    y,
    builtAt: Date.now(),
    hitsLeft: recipeId === 'spikes' ? 3 : Infinity,
    lit: recipeId === 'campfire' || recipeId === 'beacon',
    lightRadius: recipeId === 'beacon' ? 260 : recipeId === 'campfire' ? 190 : 0,
  };
  buildings.push(building);
  return building;
}

// Campfires cook raw meat left in the inventory while the player stands near.
export function cookNearFire(inventory, buildings, player, delta, state) {
  state.cookTimer = (state.cookTimer || 0) + delta;
  if (state.cookTimer < 1) return;
  state.cookTimer = 0;
  const nearFire = buildings.some(
    (building) =>
      (building.id === 'campfire' || building.id === 'beacon') &&
      Math.hypot(building.x - player.x, building.y - player.y) < 130,
  );
  if (nearFire && (inventory.meat || 0) > 0) {
    inventory.meat -= 1;
    inventory.cooked = (inventory.cooked || 0) + 1;
    return true;
  }
  return false;
}

export function litFires(buildings) {
  return buildings.filter((building) => building.lit);
}

export function spikesOf(buildings) {
  return buildings.filter((building) => building.id === 'spikes' && building.hitsLeft > 0);
}

export function shelterNear(buildings, player, radius = 150) {
  return buildings.some(
    (building) => building.id === 'shelter' && Math.hypot(building.x - player.x, building.y - player.y) < radius,
  );
}
