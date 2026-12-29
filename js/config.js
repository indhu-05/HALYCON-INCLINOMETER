/**
 * js/config.js
 * Central configuration constants for Halcyon Inclinometer (Phase 1).
 */
window.HalcyonGame = window.HalcyonGame || {};

window.HalcyonGame.Config = Object.freeze({
  TITLE: 'Halcyon Inclinometer',
  PHASE_LABEL: 'PHASE 1',

  // Logical canvas resolution (aspect ratio 16:9).
  // Rendered sharply at any display size using devicePixelRatio scaling.
  CANVAS: Object.freeze({
    WIDTH: 960,
    HEIGHT: 540,
    MAX_DPR: 2,
  }),

  // Timing constraints for the game loop.
  LOOP: Object.freeze({
    MAX_DELTA_SECONDS: 0.05, // Prevents huge jumps when tabbing away
    FPS_SAMPLE_WINDOW: 0.25, // Seconds between smoothed FPS updates
  }),

  // Game screen states / phases.
  GAME_STATES: Object.freeze({
    MENU: 'MENU',
    PLAYING: 'PLAYING',
    PAUSED: 'PAUSED',
    GAME_OVER: 'GAME_OVER',
  }),

  // Default values for a fresh game session.
  DEFAULTS: Object.freeze({
    SCORE: 0,
    LEVEL: 1,
    LIVES: 3,
    SHOW_DIAGNOSTICS: true,
    TILT_ANGLE: 0, // Reserved inclinometer state variable (degrees)
  }),

  STORAGE_KEYS: Object.freeze({
    HIGH_SCORE: 'halcyon_inclinometer_high_score_v1',
  }),

  // Centralized visual palette for consistent canvas rendering.
  COLORS: Object.freeze({
    BG_TOP: '#0b1c2c',
    BG_BOTTOM: '#050d15',
    GRID_MINOR: 'rgba(120, 178, 206, 0.07)',
    GRID_MAJOR: 'rgba(120, 178, 206, 0.16)',
    HORIZON: 'rgba(86, 204, 242, 0.65)',
    RING_OUTER: 'rgba(120, 178, 206, 0.3)',
    RING_INNER: 'rgba(86, 204, 242, 0.18)',
    TICK: 'rgba(234, 244, 250, 0.55)',
    TICK_ACCENT: '#f2c94c',
    TEXT_PRIMARY: '#eaf4fa',
    TEXT_MUTED: 'rgba(138, 165, 183, 0.85)',
    ACCENT_CYAN: '#56ccf2',
    ACCENT_AMBER: '#f2c94c',
    ACCENT_GREEN: '#4cd996',
    PANEL_BG: 'rgba(7, 16, 24, 0.72)',
    PANEL_BORDER: 'rgba(86, 204, 242, 0.25)',
  }),
});
