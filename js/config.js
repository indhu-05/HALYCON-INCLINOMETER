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
    GAME_OVER: 'GAME_OVER',
  }),

  // Curated tidepool levels selectable from the main menu.
  LEVELS: Object.freeze([
    Object.freeze({
      id: 1,
      name: 'Sunlit Shallows',
      depth: '4m',
      difficulty: 'Calm',
      accent: '#5ce1e6',
      swellDeg: 3.5,
      swellFreq: 0.8,
      description: 'Glass-clear water with a gentle rhythmic swell.',
    }),
    Object.freeze({
      id: 2,
      name: 'Kelp Lagoon',
      depth: '14m',
      difficulty: 'Steady',
      accent: '#2ec4b6',
      swellDeg: 6.5,
      swellFreq: 1.15,
      description: 'Swaying kelp currents that nudge your balance.',
    }),
    Object.freeze({
      id: 3,
      name: 'Coral Shelf',
      depth: '32m',
      difficulty: 'Brisk',
      accent: '#f4a261',
      swellDeg: 10.5,
      swellFreq: 1.55,
      description: 'Cross-tides and reef surges demand quick trim.',
    }),
    Object.freeze({
      id: 4,
      name: 'Abyssal Trench',
      depth: '68m',
      difficulty: 'Expert',
      accent: '#ff7b6b',
      swellDeg: 15.0,
      swellFreq: 2.0,
      description: 'Deep ocean rollers test precision horizon control.',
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

  STORAGE_KEYS: Object.freeze({
    HIGH_SCORE: 'halcyon_inclinometer_high_score_v1',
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
