/**
 * js/config.js
 * Central configuration constants for Halcyon Inclinometer (Phase 2 — Tidepool UI).
 */
window.HalcyonGame = window.HalcyonGame || {};

window.HalcyonGame.Config = Object.freeze({
  TITLE: 'Halcyon Inclinometer',
  SUBTITLE: 'Tidepool Balance & Horizon Instrument',
  PHASE_LABEL: 'PHASE 2',

  // Logical canvas resolution (aspect ratio 16:9).
  // Rendered sharply at any display size using devicePixelRatio scaling.
  CANVAS: Object.freeze({
    WIDTH: 960,
    HEIGHT: 540,
    MAX_DPR: 2,
  }),

  // Timing constraints for the game loop.
  LOOP: Object.freeze({
    MAX_DELTA_SECONDS: 0.05,
    FPS_SAMPLE_WINDOW: 0.25,
  }),

  // Game screen states / phases.
  GAME_STATES: Object.freeze({
    MENU: 'MENU',
    PLAYING: 'PLAYING',
    PAUSED: 'PAUSED',
    LEVEL_COMPLETE: 'LEVEL_COMPLETE',
    GAME_OVER: 'GAME_OVER',
  }),

  // Curated tidepool levels selectable from the main menu.
  // Each zone also shifts the sheltered cove sky, water, and lighting mood.
  LEVELS: Object.freeze([
    Object.freeze({
      id: 1,
      name: 'Beginner Cove',
      depth: '4m',
      difficulty: 'Easy',
      accent: '#5ce1e6',
      swellDeg: 2.5,
      swellFreq: 0.7,
      description: 'Simple tidepool with 1 rig and a wide, easy switchback path.',
      palette: Object.freeze({
        skyTop: '#2a6f87',
        skyMid: '#68b2be',
        skyHorizon: '#d9ede2',
        sunColor: '#fff3c9',
        farCliff: '#3b6472',
        midCliff: '#2d4d58',
        cliffHighlight: '#557882',
        cliffShadow: '#1b313a',
        oceanFar: '#1a758c',
        oceanMid: '#1896a3',
        oceanShallow: '#48c6c2',
        foam: 'rgba(236, 252, 249, 0.78)',
        sandLight: '#cbb38d',
        sandWet: '#8d7a60',
        pathBase: '#c3b091',
        pathStone: '#8c8376',
        rockBase: '#33464c',
        rockLight: '#5a6f73',
        rockDark: '#1c292e',
        poolDeep: '#0d6f7d',
        poolShallow: '#3cc7c4',
        grass: '#4c7a5c',
        grassTip: '#7ca87d',
      }),
    }),
    Object.freeze({
      id: 2,
      name: 'Rocky Tidepool',
      depth: '14m',
      difficulty: 'Moderate',
      accent: '#2ec4b6',
      swellDeg: 7.0,
      swellFreq: 1.25,
      description: 'Two rigs, narrow rocky paths, and load balance challenges.',
      palette: Object.freeze({
        skyTop: '#1d5669',
        skyMid: '#438e96',
        skyHorizon: '#b9dfd5',
        sunColor: '#e8f9e4',
        farCliff: '#2c535e',
        midCliff: '#224047',
        cliffHighlight: '#41696f',
        cliffShadow: '#13272c',
        oceanFar: '#115d6e',
        oceanMid: '#127e7e',
        oceanShallow: '#2ec4b6',
        foam: 'rgba(218, 249, 242, 0.72)',
        sandLight: '#b3a384',
        sandWet: '#736854',
        pathBase: '#a89c81',
        pathStone: '#737269',
        rockBase: '#273a3e',
        rockLight: '#496365',
        rockDark: '#142225',
        poolDeep: '#0a555e',
        poolShallow: '#2db2a6',
        grass: '#386b52',
        grassTip: '#669e7a',
      }),
    }),
    Object.freeze({
      id: 3,
      name: 'Coastal Switchbacks',
      depth: '32m',
      difficulty: 'Brisk',
      accent: '#f4a261',
      swellDeg: 10.5,
      swellFreq: 1.55,
      description: 'Three rigs along curved switchback paths with thermal drift.',
      palette: Object.freeze({
        skyTop: '#283d63',
        skyMid: '#8a6d87',
        skyHorizon: '#f2b88d',
        sunColor: '#ffe0a3',
        farCliff: '#4e465c',
        midCliff: '#3a3446',
        cliffHighlight: '#6f5c69',
        cliffShadow: '#201e2b',
        oceanFar: '#1b506e',
        oceanMid: '#1e7180',
        oceanShallow: '#48a6a4',
        foam: 'rgba(255, 232, 214, 0.7)',
        sandLight: '#c9a282',
        sandWet: '#826352',
        pathBase: '#ba9a80',
        pathStone: '#7a6864',
        rockBase: '#35323d',
        rockLight: '#5c525c',
        rockDark: '#1c1a24',
        poolDeep: '#105363',
        poolShallow: '#399da0',
        grass: '#5b6c4e',
        grassTip: '#939d69',
      }),
    }),
    Object.freeze({
      id: 4,
      name: 'Shifting Waters',
      depth: '68m',
      difficulty: 'Expert',
      accent: '#ff7b6b',
      swellDeg: 15.0,
      swellFreq: 2.0,
      description: 'Moving tidepools, eddy-blocked routes, and 4-rig expert balance.',
      palette: Object.freeze({
        skyTop: '#061a26',
        skyMid: '#103445',
        skyHorizon: '#2a6270',
        sunColor: '#c4f2ec',
        farCliff: '#132a36',
        midCliff: '#0e2029',
        cliffHighlight: '#244552',
        cliffShadow: '#071218',
        oceanFar: '#062b3b',
        oceanMid: '#0a4354',
        oceanShallow: '#1b7f8a',
        foam: 'rgba(176, 238, 236, 0.56)',
        sandLight: '#6a7478',
        sandWet: '#3b444a',
        pathBase: '#5d696e',
        pathStone: '#404c52',
        rockBase: '#18242b',
        rockLight: '#2f4550',
        rockDark: '#0b1217',
        poolDeep: '#063442',
        poolShallow: '#1c8c96',
        grass: '#214d48',
        grassTip: '#3e847b',
      }),
    }),
    Object.freeze({
      id: 5,
      name: 'Steep Cove',
      depth: '84m',
      difficulty: 'Master',
      accent: '#e07a5f',
      swellDeg: 17.5,
      swellFreq: 2.2,
      tightTolerance: true,
      description: 'Steep switchbacks, multiple loads, and tight balance tolerances.',
      palette: Object.freeze({
        skyTop: '#161b33',
        skyMid: '#3a3254',
        skyHorizon: '#b56576',
        sunColor: '#ffcad4',
        farCliff: '#2d2640',
        midCliff: '#211c30',
        cliffHighlight: '#4b3f61',
        cliffShadow: '#120f1c',
        oceanFar: '#12354f',
        oceanMid: '#184e68',
        oceanShallow: '#2a7f8e',
        foam: 'rgba(255, 224, 230, 0.64)',
        sandLight: '#9e8478',
        sandWet: '#614e48',
        pathBase: '#877268',
        pathStone: '#574a49',
        rockBase: '#24202e',
        rockLight: '#423b52',
        rockDark: '#12101a',
        poolDeep: '#0c3b4d',
        poolShallow: '#287a8c',
        grass: '#3b5249',
        grassTip: '#6b8778',
      }),
    }),
    Object.freeze({
      id: 6,
      name: 'Moon Tide Challenge',
      depth: '96m',
      difficulty: 'Grandmaster',
      accent: '#a0e8af',
      swellDeg: 18.5,
      swellFreq: 2.35,
      description: 'Five rigs, narrow paths, moving eddies, and shifting temperature.',
      palette: Object.freeze({
        skyTop: '#071324',
        skyMid: '#132d46',
        skyHorizon: '#3a6b7c',
        sunColor: '#e6f9ff',
        farCliff: '#16283b',
        midCliff: '#101f2e',
        cliffHighlight: '#2b4761',
        cliffShadow: '#08111a',
        oceanFar: '#082538',
        oceanMid: '#0d3b52',
        oceanShallow: '#1b6b78',
        foam: 'rgba(214, 248, 255, 0.65)',
        sandLight: '#7b878f',
        sandWet: '#455059',
        pathBase: '#69747d',
        pathStone: '#434d57',
        rockBase: '#18222b',
        rockLight: '#2d3f4f',
        rockDark: '#0b1117',
        poolDeep: '#072d3d',
        poolShallow: '#197582',
        grass: '#264d4b',
        grassTip: '#4d8a80',
      }),
    }),
    Object.freeze({
      id: 7,
      name: 'Tidepool Master',
      depth: '120m',
      difficulty: 'Legend',
      accent: '#f6d28b',
      swellDeg: 20.0,
      swellFreq: 2.5,
      tightTolerance: true,
      description: 'Final cove: 5 rigs, 4 loads, rapid tides, and master tolerances.',
      palette: Object.freeze({
        skyTop: '#050e1c',
        skyMid: '#0f2842',
        skyHorizon: '#356a78',
        sunColor: '#ffe9b3',
        farCliff: '#182638',
        midCliff: '#111c2b',
        cliffHighlight: '#364d66',
        cliffShadow: '#080e17',
        oceanFar: '#072236',
        oceanMid: '#0d3952',
        oceanShallow: '#217582',
        foam: 'rgba(255, 240, 200, 0.7)',
        sandLight: '#8c7e6d',
        sandWet: '#4d463f',
        pathBase: '#786c5e',
        pathStone: '#4c4642',
        rockBase: '#1b2029',
        rockLight: '#343d4d',
        rockDark: '#0b0e14',
        poolDeep: '#082c3b',
        poolShallow: '#227c8a',
        grass: '#2a4d45',
        grassTip: '#598c7a',
      }),
    }),
  ]),

  // Default values for a fresh game session.
  DEFAULTS: Object.freeze({
    SCORE: 0,
    LEVEL: 1,
    LIVES: 3,
    SHOW_DIAGNOSTICS: false, // Clean ocean view by default; toggle with I or button
    TILT_ANGLE: 0,
  }),

  // Player character physics & spawn defaults.
  PLAYER: Object.freeze({
    RADIUS: 15,
    SPAWN_X: 480,
    SPAWN_Y: 382,
    MAX_SPEED: 225,        // Pixels per second on dry sand/path
    ACCELERATION: 1180,    // Smooth ramp-up (px/s²)
    FRICTION: 8.5,         // Smooth damping when keys are released
    WATER_SPEED_FACTOR: 0.78, // Slight natural drag in shallow water/tidepools
  }),

  // Inclinometer rig balance & plumb-bob physics constants.
  RIGS: Object.freeze({
    INTERACT_RADIUS: 78,
    CLICK_RADIUS: 42,
    MAX_TILT_DEG: 28,
    BALANCED_TILT_DEG: 3.5, // Rig beam tilt must be within ±3.5°
    BALANCED_BOB_DEG: 4.0,  // Plumb-bob swing angle must settle within ±4.0°
    BALANCED_DIFF_DEG: 4.0, // |tilt - bob| alignment tolerance
    MANUAL_TILT_RATE: 34,   // Degrees per second when holding Q / E
    AUTO_LEVEL_RATE: 42,    // Degrees per second when holding Space or clicking rig
    AUTO_BOB_DAMPING: 9.0,  // Extra plumb-bob stabilization while auto-leveling
    LOCK_DURATION: 0.45,    // Seconds inside green balance zone to lock & score
    BALANCE_SCORE: 100,
    ALL_BALANCED_BONUS: 250,
    COLOR_BALANCED: '#2ee68a',   // Clear GREEN for balanced
    COLOR_UNBALANCED: '#ff5a5f', // Clear RED for unbalanced
  }),

  // Movable loads on the coastal switchback paths (Phase 7).
  LOADS: Object.freeze({
    RADIUS: 16,
    PUSH_RADIUS_PAD: 10,
    FRICTION: 7.5,
    MAX_SPEED: 140,
    SAFE_SPEED: 88,          // Pushing faster than this drains stability
    TIP_TILT_DEG: 24,        // Load tips over if |tilt| reaches 24°
    RECOVERY_RATE: 0.45,     // Stability recovery per second when steady
    TIP_RESET_TIME: 1.8,     // Seconds before a tipped load rights itself
  }),

  // Ambient temperature cycle (Phase 8).
  TEMPERATURE: Object.freeze({
    BASE_C: 20.0,
    AMPLITUDE_C: 5.5,       // Swings between ~14.5°C and ~25.5°C
    CYCLE_SPEED: 0.22,      // Radians per second
    THERMAL_DRIFT_DEG: 0.45, // Subtle deg/s nudge on inclinometer balance
    PHASE_EXPANSION: 'EXPANSION',
    PHASE_CONTRACTION: 'CONTRACTION',
  }),

  // Moon-tide & eddy system (Phase 9).
  TIDES: Object.freeze({
    CYCLE_SPEED: 0.16,        // Radians per second
    BLOCK_THRESHOLD: 0.58,    // Tide level >= 0.58 floods & blocks low coastal paths
    EDDY_PUSH_STRENGTH: 68,   // Gentle swirling current force on player
  }),

  STORAGE_KEYS: Object.freeze({
    HIGH_SCORE: 'halcyon_inclinometer_high_score_v1',
    PROGRESS: 'halcyon_inclinometer_progress_v1',
  }),

  // Tidepool ocean visual palette for canvas rendering.
  COLORS: Object.freeze({
    BG_TOP: '#0a3d4a',
    BG_MID: '#062834',
    BG_BOTTOM: '#03151d',
    CAUSTIC: 'rgba(130, 238, 232, 0.08)',
    WAVE_BACK: 'rgba(20, 145, 155, 0.16)',
    WAVE_FRONT: 'rgba(46, 196, 182, 0.12)',
    BUBBLE_FILL: 'rgba(184, 242, 230, 0.16)',
    BUBBLE_STROKE: 'rgba(184, 242, 230, 0.38)',
    GRID_MINOR: 'rgba(148, 214, 212, 0.055)',
    GRID_MAJOR: 'rgba(148, 214, 212, 0.13)',
    HORIZON: 'rgba(92, 225, 230, 0.78)',
    RING_OUTER: 'rgba(184, 242, 230, 0.28)',
    RING_INNER: 'rgba(46, 196, 182, 0.22)',
    TICK: 'rgba(238, 249, 248, 0.5)',
    TICK_ACCENT: '#f6d28b',
    CORAL_ACCENT: '#ff7b6b',
    TEXT_PRIMARY: '#eef9f8',
    TEXT_MUTED: 'rgba(166, 212, 216, 0.85)',
    ACCENT_SEAFOAM: '#5ce1e6',
    ACCENT_TEAL: '#2ec4b6',
    ACCENT_GOLD: '#f6d28b',
    PANEL_BG: 'rgba(4, 27, 36, 0.76)',
    PANEL_BORDER: 'rgba(92, 225, 230, 0.28)',
  }),
});
