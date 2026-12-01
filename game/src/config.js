// EMBERFALL — tuning constants. One place for every number that shapes the game.
export const GAME_TITLE = 'EMBERFALL';
export const GAME_SUBTITLE = 'Survive the Long Night';

// World
export const WORLD_WIDTH = 2400;
export const WORLD_HEIGHT = 1800;
export const VIEW_WIDTH = 1280;
export const VIEW_HEIGHT = 720;

// Clock: one full day is 120 seconds of play.
export const DAY_LENGTH_SECONDS = 75;
export const NIGHT_LENGTH_SECONDS = 45;
export const DAYS_TO_WIN = 5;

// Player
export const PLAYER_RADIUS = 16;
export const PLAYER_SPEED = 215; // pixels per second
export const PLAYER_MAX_HEALTH = 100;
export const PLAYER_MAX_HUNGER = 100;
export const HUNGER_DRAIN_PER_SECOND = 0.55;
export const STARVE_DAMAGE_PER_SECOND = 3;
export const HEALTH_REGEN_PER_SECOND = 1.2; // while fed
export const CAMPFIRE_HEAL_PER_SECOND = 2.5; // while near a lit campfire
export const AXE_DAMAGE = 34;
export const AXE_RANGE = 58;
export const AXE_SWING_SECONDS = 0.34;

// Resources gathered per hit
export const TREE_WOOD_PER_HIT = 2;
export const TREE_HITS = 3;
export const ROCK_STONE_PER_HIT = 2;
export const ROCK_HITS = 3;
export const BUSH_BERRIES = 3;
export const BUSH_FIBER = 2;

// Eating
export const BERRY_HUNGER = 18;
export const COOKED_MEAT_HUNGER = 45;
export const RAW_MEAT_HUNGER = 8;

// Wolves
export const WOLF_HEALTH = 68;
export const WOLF_SPEED = 150;
export const WOLF_DAMAGE = 9;
export const WOLF_ATTACK_SECONDS = 0.9;
export const WOLF_MEAT_DROP = 2;
export const WOLVES_PER_NIGHT = 3;
export const WOLF_FIRE_AVOID_RADIUS = 150;

// Crafting recipes: id, name, key, cost, description
export const RECIPES = [
  {
    id: 'campfire',
    name: 'Campfire',
    key: '1',
    cost: { wood: 5, stone: 3 },
    description: 'Light and warmth. Wolves keep away, food cooks, wounds mend.',
  },
  {
    id: 'spikes',
    name: 'Wooden Spikes',
    key: '2',
    cost: { wood: 4 },
    description: 'Sharp stakes. Wolves that charge through take heavy damage.',
  },
  {
    id: 'shelter',
    name: 'Shelter',
    key: '3',
    cost: { wood: 10, fiber: 4 },
    description: 'A lean-to roof. Resting nearby slowly restores health.',
  },
  {
    id: 'torch',
    name: 'Torch',
    key: '4',
    cost: { wood: 2, fiber: 1 },
    description: 'Carry light with you. Pushes the night back a little.',
  },
  {
    id: 'beacon',
    name: 'Signal Beacon',
    key: '5',
    cost: { wood: 20, stone: 10 },
    description: 'A great fire to call the rescue ship. Light it to win.',
  },
];

// World generation counts
export const WORLD_TREES = 46;
export const WORLD_ROCKS = 26;
export const WORLD_BUSHES = 22;
export const WORLD_FLOWERS = 60;
export const WORLD_POND_COUNT = 2;
