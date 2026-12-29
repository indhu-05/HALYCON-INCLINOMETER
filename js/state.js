/**
 * js/state.js
 * Basic game state management, level selection, and safe high-score persistence.
 */
window.HalcyonGame = window.HalcyonGame || {};

(function (Game) {
  'use strict';

  const { GAME_STATES, DEFAULTS, STORAGE_KEYS, CANVAS, LEVELS } = Game.Config;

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

  function loadProgress() {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEYS.PROGRESS);
      if (!raw) return { highestUnlocked: 1, completedLevels: [] };
      const parsed = JSON.parse(raw);
      const highestUnlocked = Math.max(1, Math.min(LEVELS.length, Number(parsed.highestUnlocked) || 1));
      const completedLevels = Array.isArray(parsed.completedLevels)
        ? parsed.completedLevels.filter((id) => Number.isInteger(id) && id >= 1 && id <= LEVELS.length)
        : [];
      return { highestUnlocked, completedLevels };
    } catch {
      return { highestUnlocked: 1, completedLevels: [] };
    }
  }

  function saveProgress(progress) {
    try {
      window.localStorage.setItem(STORAGE_KEYS.PROGRESS, JSON.stringify(progress));
    } catch {
      // Ignore storage errors
    }
  }

  function getLevelConfig(levelId) {
    return LEVELS.find((lvl) => lvl.id === levelId) || LEVELS[0];
  }

  function createInitialState() {
    return {
      // High-level screen state: MENU | PLAYING | PAUSED | GAME_OVER
      phase: GAME_STATES.MENU,

      // UI overlay state
      instructionsOpen: false,

      // Core player / session metrics
      score: DEFAULTS.SCORE,
      highScore: loadHighScore(),
      progress: loadProgress(),
      selectedLevel: DEFAULTS.LEVEL,
      level: DEFAULTS.LEVEL,
      lives: DEFAULTS.LIVES,

      // Timing & loop telemetry
      elapsedTime: 0,
      totalTime: 0,
      deltaTime: 0,
      frameCount: 0,
      fps: 0,

      // Display toggles
      showDiagnostics: DEFAULTS.SHOW_DIAGNOSTICS,

      // Ambient environment (Phase 8 temperature cycle)
      environment: Game.Temperature
        ? Game.Temperature.createEnvironmentState()
        : { temperatureC: 20.0, tempPhase: 'EXPANSION', thermalDrift: 0 },

      // Moon-tide & eddy state (Phase 9)
      tides: Game.Tides
        ? Game.Tides.createTideState()
        : { level: 0.72, phaseLabel: 'RECEDING', blockedPaths: [] },

      // World bounds & inclinometer state
      world: {
        width: CANVAS.WIDTH,
        height: CANVAS.HEIGHT,
        centerX: CANVAS.WIDTH / 2,
        centerY: CANVAS.HEIGHT / 2,
      },
      instrument: {
        tiltAngle: DEFAULTS.TILT_ANGLE,
        angularVelocity: 0,
        targetAngle: 0,
      },

      // Active rig tracking & level completion gate (Phase 6)
      activeRigId: null,
      allRigsBalanced: false,
      completionBlockedTimer: 0,
      completionBlockedMessage: '',

      // Reserved entity buckets (player, rigs & loads spawned immediately for Cove presence)
      entities: {
        player: Game.Player ? Game.Player.createPlayer({ centerX: CANVAS.WIDTH / 2, centerY: CANVAS.HEIGHT / 2 }) : null,
        rigs: Game.Rigs ? Game.Rigs.createRigs(getLevelConfig(DEFAULTS.LEVEL)) : [],
        loads: Game.Loads ? Game.Loads.createLoads(getLevelConfig(DEFAULTS.LEVEL)) : [],
        obstacles: [],
        collectibles: [],
        particles: [],
      },
    };
  }

  function isLevelUnlocked(state, levelId) {
    return !state.progress || levelId <= state.progress.highestUnlocked;
  }

  function isLevelCompleted(state, levelId) {
    return Boolean(state.progress && state.progress.completedLevels.includes(levelId));
  }

  function markLevelCompleted(state, levelId) {
    if (!state.progress) {
      state.progress = { highestUnlocked: 1, completedLevels: [] };
    }
    if (!state.progress.completedLevels.includes(levelId)) {
      state.progress.completedLevels.push(levelId);
    }
    if (levelId >= state.progress.highestUnlocked && levelId < LEVELS.length) {
      state.progress.highestUnlocked = levelId + 1;
    }
    saveProgress(state.progress);
  }

  function selectLevel(state, levelId) {
    const id = Number(levelId);
    if (!isLevelUnlocked(state, id)) {
      return getLevelConfig(state.selectedLevel);
    }
    const config = getLevelConfig(id);
    state.selectedLevel = config.id;
    state.level = config.id;
    if (Game.Rigs) {
      state.entities.rigs = Game.Rigs.createRigs(config);
      state.activeRigId = null;
      state.allRigsBalanced = false;
    }
    if (Game.Loads) {
      state.entities.loads = Game.Loads.createLoads(config);
    }
    return config;
  }

  function resetSessionState(state, nextPhase = GAME_STATES.PLAYING) {
    const levelCfg = getLevelConfig(state.selectedLevel);

    state.phase = nextPhase;
    state.instructionsOpen = false;
    state.score = DEFAULTS.SCORE;
    state.level = state.selectedLevel;
    state.lives = DEFAULTS.LIVES;
    state.elapsedTime = 0;
    state.activeRigId = null;
    state.allRigsBalanced = false;
    state.completionBlockedTimer = 0;
    state.completionBlockedMessage = '';

    state.instrument.tiltAngle = DEFAULTS.TILT_ANGLE;
    state.instrument.angularVelocity = 0;
    state.instrument.targetAngle = 0;

    state.entities.player = Game.Player ? Game.Player.createPlayer(state.world) : null;
    state.entities.rigs = Game.Rigs ? Game.Rigs.createRigs(levelCfg) : [];
    state.entities.loads = Game.Loads ? Game.Loads.createLoads(levelCfg) : [];
    state.entities.obstacles.length = 0;
    state.entities.collectibles.length = 0;
    state.entities.particles.length = 0;
  }

  function setPhase(state, nextPhase) {
    if (!Object.values(GAME_STATES).includes(nextPhase)) {
      throw new Error(`Invalid game phase: ${nextPhase}`);
    }

    state.phase = nextPhase;

    if (
      (nextPhase === GAME_STATES.GAME_OVER || nextPhase === GAME_STATES.LEVEL_COMPLETE) &&
      state.score > state.highScore
    ) {
      state.highScore = state.score;
      saveHighScore(state.highScore);
    }
  }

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
    selectLevel,
    isLevelUnlocked,
    isLevelCompleted,
    markLevelCompleted,
    getLevelConfig,
    setPhase,
    addScore,
    loadHighScore,
    saveHighScore,
    loadProgress,
    saveProgress,
  };
})(window.HalcyonGame);
