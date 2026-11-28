import {SpriteConfig} from './utils/helper';

/**
 * Configuration for Chomp Wing.
 */
export const CONFIG = {
  // Core Game
  title: {
    value: 'Chomp Wing',
    type: 'string',
    label: 'Game Title',
    group: 'GAME',
  },
  baseCanvasWidth: {
    value: 540,
    type: 'number',
    label: 'Base Canvas Width',
    group: 'GAME',
  },
  baseCanvasHeight: {
    value: 960,
    type: 'number',
    label: 'Base Canvas Height',
    group: 'GAME',
  },

  // System Constants
  targetFPS: {
    value: 60,
    type: 'number',
    label: 'Target FPS',
    group: 'SYSTEM',
  },
  stepMs: {
    value: 1000 / 60,
    type: 'number',
    label: 'Step MS',
    group: 'SYSTEM',
  },
  maxSubSteps: {
    value: 5,
    type: 'number',
    label: 'Max Sub Steps',
    group: 'SYSTEM',
  },

  // Visuals & Theme
  playerSprite: {
    value: undefined as SpriteConfig | undefined,
    type: 'sprite',
    label: 'Player Sprite',
    group: 'Visuals',
  },
  backgroundColor: {
    value: '#100720',
    type: 'color',
    label: 'Background Color',
    group: 'THEME',
  },
  primaryColor: {
    value: '#2dd4bf',
    type: 'color',
    label: 'Primary Color',
    group: 'THEME',
  },
  fontFamily: {
    value: "'Fredoka', sans-serif",
    type: 'string',
    label: 'Font Family',
    group: 'THEME',
  },

  // Audio
  defaultMusicVolume: {
    value: 0.45,
    type: 'number',
    label: 'Default Music Volume',
    group: 'AUDIO',
  },
  defaultSfxVolume: {
    value: 0.65,
    type: 'number',
    label: 'Default SFX Volume',
    group: 'AUDIO',
  },

  // Physics (60fps normalized)
  gravity: {
    value: 0.48,
    type: 'number',
    label: 'Gravity',
    group: 'Physics',
  },
  flapImpulse: {
    value: -8.2,
    type: 'number',
    label: 'Flap Impulse',
    group: 'Physics',
  },
  terminalVelocity: {
    value: 12.5,
    type: 'number',
    label: 'Terminal Velocity',
    group: 'Physics',
  },
  flapPitchDeg: {
    value: -25,
    type: 'number',
    label: 'Flap Pitch Angle (deg)',
    group: 'Physics',
  },
  maxDivePitchDeg: {
    value: 75,
    type: 'number',
    label: 'Max Dive Pitch Angle (deg)',
    group: 'Physics',
  },
  playerHitboxRadius: {
    value: 20,
    type: 'number',
    label: 'Player Hitbox Radius',
    group: 'Physics',
  },

  // World & Obstacles
  scrollSpeed: {
    value: 3.1,
    type: 'number',
    label: 'Scroll Speed',
    group: 'World',
  },
  parallaxFactor: {
    value: 0.35,
    type: 'number',
    label: 'Cavern Parallax Factor',
    group: 'World',
  },
  totemGapHeight: {
    value: 190,
    type: 'number',
    label: 'Totem Gap Height',
    group: 'World',
  },
  totemSpacing: {
    value: 290,
    type: 'number',
    label: 'Totem Horizontal Spacing',
    group: 'World',
  },
  totemDrawWidth: {
    value: 104,
    type: 'number',
    label: 'Totem Pillar Width',
    group: 'World',
  },
  groundHeight: {
    value: 112,
    type: 'number',
    label: 'Rune Ground Height',
    group: 'World',
  },
  playerDrawSize: {
    value: 92,
    type: 'number',
    label: 'Player Sprite Size',
    group: 'World',
  },
  playerSpawnX: {
    value: 148,
    type: 'number',
    label: 'Player X Position',
    group: 'World',
  },
  playerSpawnY: {
    value: 390,
    type: 'number',
    label: 'Player Start Y Position',
    group: 'World',
  },

  // Rules & Progression
  bronzeMedalScore: {
    value: 10,
    type: 'number',
    label: 'Bronze Medal Score',
    group: 'Rules',
  },
  silverMedalScore: {
    value: 25,
    type: 'number',
    label: 'Silver Medal Score',
    group: 'Rules',
  },
  goldMedalScore: {
    value: 50,
    type: 'number',
    label: 'Gold Medal Score',
    group: 'Rules',
  },
  crownMedalScore: {
    value: 100,
    type: 'number',
    label: 'Monster Crown Medal Score',
    group: 'Rules',
  },
  restartCooldownMs: {
    value: 400,
    type: 'number',
    label: 'Game Over Tap Cooldown (ms)',
    group: 'Rules',
  },

  // Assets (Exact metadata resolutions & aspect ratios)
  assetCavernBgAspectRatio: {
    value: 1376 / 768,
    type: 'number',
    label: 'Cavern Background Aspect Ratio',
    group: 'ASSETS',
  },
  assetCavernBgWidth: {
    value: 1376,
    type: 'number',
    label: 'Cavern Background Width',
    group: 'ASSETS',
  },
  assetCavernBgHeight: {
    value: 768,
    type: 'number',
    label: 'Cavern Background Height',
    group: 'ASSETS',
  },
  assetTotemBottomAspectRatio: {
    value: 248 / 776,
    type: 'number',
    label: 'Bottom Totem Aspect Ratio',
    group: 'ASSETS',
  },
  assetTotemBottomWidth: {
    value: 248,
    type: 'number',
    label: 'Bottom Totem Width',
    group: 'ASSETS',
  },
  assetTotemBottomHeight: {
    value: 776,
    type: 'number',
    label: 'Bottom Totem Height',
    group: 'ASSETS',
  },
  assetTotemTopAspectRatio: {
    value: 300 / 834,
    type: 'number',
    label: 'Top Totem Aspect Ratio',
    group: 'ASSETS',
  },
  assetTotemTopWidth: {
    value: 300,
    type: 'number',
    label: 'Top Totem Width',
    group: 'ASSETS',
  },
  assetTotemTopHeight: {
    value: 834,
    type: 'number',
    label: 'Top Totem Height',
    group: 'ASSETS',
  },
  assetRuneGroundAspectRatio: {
    value: 944 / 232,
    type: 'number',
    label: 'Rune Ground Aspect Ratio',
    group: 'ASSETS',
  },
  assetRuneGroundWidth: {
    value: 944,
    type: 'number',
    label: 'Rune Ground Width',
    group: 'ASSETS',
  },
  assetRuneGroundHeight: {
    value: 232,
    type: 'number',
    label: 'Rune Ground Height',
    group: 'ASSETS',
  },
  assetPlayerIdleAspectRatio: {
    value: 1,
    type: 'number',
    label: 'Player Idle Frame Aspect Ratio',
    group: 'ASSETS',
  },
  assetPlayerIdleFrameWidth: {
    value: 512,
    type: 'number',
    label: 'Player Idle Frame Width',
    group: 'ASSETS',
  },
  assetPlayerIdleFrameHeight: {
    value: 512,
    type: 'number',
    label: 'Player Idle Frame Height',
    group: 'ASSETS',
  },
  assetPlayerIdleTotalFrames: {
    value: 16,
    type: 'number',
    label: 'Player Idle Total Frames',
    group: 'ASSETS',
  },
  assetPlayerIdleFps: {
    value: 8,
    type: 'number',
    label: 'Player Idle FPS',
    group: 'ASSETS',
  },
  assetPlayerFlyAspectRatio: {
    value: 1,
    type: 'number',
    label: 'Player Fly Frame Aspect Ratio',
    group: 'ASSETS',
  },
  assetPlayerFlyFrameWidth: {
    value: 512,
    type: 'number',
    label: 'Player Fly Frame Width',
    group: 'ASSETS',
  },
  assetPlayerFlyFrameHeight: {
    value: 512,
    type: 'number',
    label: 'Player Fly Frame Height',
    group: 'ASSETS',
  },
  assetPlayerFlyTotalFrames: {
    value: 16,
    type: 'number',
    label: 'Player Fly Total Frames',
    group: 'ASSETS',
  },
  assetPlayerFlyFps: {
    value: 14,
    type: 'number',
    label: 'Player Fly FPS',
    group: 'ASSETS',
  },
};

// Merge customized config values if present (injected by Playground)
const {playgroundConfig} = globalThis as {
  playgroundConfig?: Record<string, unknown>;
};
if (playgroundConfig) {
  for (const [key, value] of Object.entries(playgroundConfig)) {
    if (key in CONFIG) {
      Object.assign(CONFIG[key as keyof typeof CONFIG], {value});
    }
  }
}

/**
 * Type helper for reading values in game code
 */
export type ConfigKey = keyof typeof CONFIG;

/**
 * Gets a configuration value by key.
 * @param key The configuration key.
 * @return The configuration value.
 */
export function getConfig<K extends ConfigKey>(
  key: K,
): (typeof CONFIG)[K]['value'] {
  return CONFIG[key].value;
}

/**
 * Thematic palette & typography tokens for Chomp Wing.
 */
export const THEME = {
  displayFont: "'Creepster', 'Fredoka', cursive",
  uiFont: "'Fredoka', sans-serif",
  colors: {
    cavernDeep: '#100720',
    cavernPanel: '#1b0e30',
    cavernBorder: '#5b21b6',
    tealGlow: '#2dd4bf',
    violetRune: '#a855f7',
    amberEye: '#fbbf24',
    boneIvory: '#fef3c7',
    crimsonMoon: '#f43f5e',
    obsidianStone: '#1e1b2e',
    mossGreen: '#166534',
    bronze: '#d97706',
    silver: '#cbd5e1',
    gold: '#facc15',
    crown: '#e879f9',
  },
  ui: {
    panelRadius: '1rem',
    buttonRadius: '9999px',
    borderWidth: '2px',
  },
};

export const PRESETS = {};

export const BEST_SCORE_STORAGE_KEY = 'chomp_wing_best_score_v1';
