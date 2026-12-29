/**
 * js/state.js
 * Basic game state management, defaults, and safe high-score persistence.
 */
window.HalcyonGame = window.HalcyonGame || {};

(function (Game) {
  'use strict';

  const { GAME_STATES, DEFAULTS, STORAGE_KEYS, CANVAS } = Game.Config;

  function loadHighScore() {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEYS.HIGH_SCORE);
      const parsed = Number.parseInt(raw, 10);
      return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
    } catch {
      return 0;
    }
  }

  function saveHighScore(value) {
    try {
      window.localStorage.setItem(STORAGE_KEYS.HIGH_SCORE, String(Math.floor(value)));
    } catch {
      // Ignore storage errors (e.g., restricted file:// contexts)
    }
  }

  /**
   * Builds a fresh state object for the entire game.
   * Entity collections and instrument fields are pre-defined here so
   * future phases can plug in mechanics cleanly.
   */
  function createInitialState() {
    return {
      // High-level screen state: MENU | PLAYING | PAUSED | GAME_OVER
      phase: GAME_STATES.MENU,

      // Core player / session metrics
      score: DEFAULTS.SCORE,
      highScore: loadHighScore(),
      level: DEFAULTS.LEVEL,
      lives: DEFAULTS.LIVES,

      // Timing & loop telemetry
      elapsedTime: 0, // Active play time in seconds
      totalTime: 0,   // Total engine uptime in seconds (runs in MENU for ambience)
      deltaTime: 0,   // Most recent clamped frame delta (seconds)
      frameCount: 0,
      fps: 0,

      // Display toggles
      showDiagnostics: DEFAULTS.SHOW_DIAGNOSTICS,

      // World bounds & placeholder instrument state for upcoming phases
      world: {
        width: CANVAS.WIDTH,
        height: CANVAS.HEIGHT,
        centerX: CANVAS.WIDTH / 2,
        centerY: CANVAS.HEIGHT / 2,
      },
      instrument: {
        tiltAngle: DEFAULTS.TILT_ANGLE, // Degrees (-90 to +90)
        angularVelocity: 0,
        targetAngle: 0,
      },

      // Reserved entity buckets (populated in later phases)
      entities: {
        player: null,
        obstacles: [],
        collectibles: [],
        particles: [],
      },
    };
  }

  /**
   * Resets session-specific variables while preserving persistent data
   * such as highScore and UI diagnostic preferences.
   */
  function resetSessionState(state, nextPhase = GAME_STATES.PLAYING) {
    state.phase = nextPhase;
    state.score = DEFAULTS.SCORE;
    state.level = DEFAULTS.LEVEL;
    state.lives = DEFAULTS.LIVES;
    state.elapsedTime = 0;

    state.instrument.tiltAngle = DEFAULTS.TILT_ANGLE;
    state.instrument.angularVelocity = 0;
    state.instrument.targetAngle = 0;

    state.entities.player = null;
    state.entities.obstacles.length = 0;
    state.entities.collectibles.length = 0;
    state.entities.particles.length = 0;
  }

  /**
   * Updates game phase and keeps highScore synchronized if entering GAME_OVER.
   */
  function setPhase(state, nextPhase) {
    if (!Object.values(GAME_STATES).includes(nextPhase)) {
      throw new Error(`Invalid game phase: ${nextPhase}`);
    }

    state.phase = nextPhase;

    if (nextPhase === GAME_STATES.GAME_OVER && state.score > state.highScore) {
      state.highScore = state.score;
      saveHighScore(state.highScore);
    }
  }

  /**
   * Safely adds points and updates high score immediately if beaten.
   */
  function addScore(state, points) {
    if (!Number.isFinite(points) || points === 0) return;
    state.score = Math.max(0, state.score + points);
    if (state.score > state.highScore) {
      state.highScore = state.score;
      saveHighScore(state.highScore);
    }
  }

  Game.State = {
    createInitialState,
    resetSessionState,
    setPhase,
    addScore,
    loadHighScore,
    saveHighScore,
  };
})(window.HalcyonGame);
