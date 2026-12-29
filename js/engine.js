/**
 * js/engine.js
 * Core game loop and lifecycle controller.
 */
window.HalcyonGame = window.HalcyonGame || {};

(function (Game) {
  'use strict';

  const { LOOP, GAME_STATES } = Game.Config;

  class GameEngine {
    constructor({ state, renderer, input, onStateChange }) {
      this.state = state;
      this.renderer = renderer;
      this.input = input;
      this.onStateChange = typeof onStateChange === 'function' ? onStateChange : () => {};

      this._rafId = null;
      this._isRunning = false;
      this._lastTimestamp = 0;
      this._fpsTimer = 0;
      this._fpsFrames = 0;

      this._loop = this._tick.bind(this);
    }

    startLoop() {
      if (this._isRunning) return;
      this._isRunning = true;
      this._lastTimestamp = performance.now();
      this._rafId = window.requestAnimationFrame(this._loop);
    }

    stopLoop() {
      this._isRunning = false;
      if (this._rafId !== null) {
        window.cancelAnimationFrame(this._rafId);
        this._rafId = null;
      }
    }

    selectLevel(levelId) {
      Game.State.selectLevel(this.state, levelId);
      this.onStateChange(this.state);
    }

    setInstructionsOpen(isOpen) {
      this.state.instructionsOpen = Boolean(isOpen);
      this.onStateChange(this.state);
    }

    toggleInstructions() {
      this.setInstructionsOpen(!this.state.instructionsOpen);
    }

    startGame() {
      Game.State.resetSessionState(this.state, GAME_STATES.PLAYING);
      this.onStateChange(this.state);
    }

    pauseGame() {
      if (this.state.phase !== GAME_STATES.PLAYING) return;
      Game.State.setPhase(this.state, GAME_STATES.PAUSED);
      this.onStateChange(this.state);
    }

    resumeGame() {
      if (this.state.phase !== GAME_STATES.PAUSED) return;
      this.state.instructionsOpen = false;
      Game.State.setPhase(this.state, GAME_STATES.PLAYING);
      this._lastTimestamp = performance.now();
      this.onStateChange(this.state);
    }

    togglePause() {
      if (this.state.phase === GAME_STATES.PLAYING) {
        this.pauseGame();
      } else if (this.state.phase === GAME_STATES.PAUSED) {
        this.resumeGame();
      }
    }

    returnToMenu() {
      Game.State.resetSessionState(this.state, GAME_STATES.MENU);
      this.onStateChange(this.state);
    }

    triggerGameOver() {
      if (this.state.phase === GAME_STATES.GAME_OVER) return;
      Game.State.setPhase(this.state, GAME_STATES.GAME_OVER);
      this.onStateChange(this.state);
    }

    /**
     * Enforces Phase 6 rule: prevents level completion until ALL required rigs
     * report GREEN / BALANCED (both tilt and plumb-bob angle within tolerance).
     */
    attemptLevelComplete() {
      if (this.state.phase !== GAME_STATES.PLAYING) return { allowed: false };

      const summary = Game.Rigs
        ? Game.Rigs.getBalanceSummary(this.state.entities.rigs)
        : { balancedCount: 0, totalRequired: 0, allBalanced: true, remainingIds: [] };

      if (!summary.allBalanced) {
        const missing = summary.remainingIds.join(', ');
        this.state.completionBlockedTimer = 2.6;
        this.state.completionBlockedMessage = `LEVEL LOCKED — BALANCE: ${missing}`;
        if (Game.Audio) Game.Audio.playBlockedTone();
        this.onStateChange(this.state);
        return { allowed: false, ...summary };
      }

      this.state.completionBlockedTimer = 0;
      this.state.completionBlockedMessage = '';
      Game.State.markLevelCompleted(this.state, this.state.level);
      if (Game.Audio) {
        Game.Audio.playLevelCompleteFanfare(this.state.level >= Game.Config.LEVELS.length);
      }
      Game.State.setPhase(this.state, GAME_STATES.LEVEL_COMPLETE);
      this.onStateChange(this.state);
      return { allowed: true, ...summary };
    }

    nextLevel() {
      const levels = Game.Config.LEVELS;
      const nextId = this.state.selectedLevel < levels.length ? this.state.selectedLevel + 1 : 1;
      Game.State.selectLevel(this.state, nextId);
      Game.State.resetSessionState(this.state, GAME_STATES.PLAYING);
      this.onStateChange(this.state);
    }

    toggleDiagnostics() {
      this.state.showDiagnostics = !this.state.showDiagnostics;
      this.onStateChange(this.state);
    }

    _tick(timestamp) {
      if (!this._isRunning) return;

      const rawDt = (timestamp - this._lastTimestamp) / 1000;
      this._lastTimestamp = timestamp;

      const dt = Math.min(Math.max(rawDt, 0), LOOP.MAX_DELTA_SECONDS);

      this.state.deltaTime = dt;
      this.state.totalTime += dt;
      this.state.frameCount += 1;

      if (Game.Temperature) {
        Game.Temperature.updateTemperature(this.state, Game.State.getLevelConfig(this.state.level));
      }
      if (Game.Tides) {
        Game.Tides.updateTides(this.state, dt, Game.State.getLevelConfig(this.state.level));
      }

      this._updateFps(dt);
      this._update(dt);
      this.renderer.render(this.state);

      this._rafId = window.requestAnimationFrame(this._loop);
    }

    _updateFps(dt) {
      this._fpsTimer += dt;
      this._fpsFrames += 1;

      if (this._fpsTimer >= LOOP.FPS_SAMPLE_WINDOW) {
        this.state.fps = Math.round(this._fpsFrames / this._fpsTimer);
        this._fpsTimer = 0;
        this._fpsFrames = 0;
        this.onStateChange(this.state);
      }
    }

    _update(dt) {
      const levelCfg = Game.State.getLevelConfig(this.state.level);

      // Gentle ambient swell preview on the main menu (matches selected level!)
      if (this.state.phase === GAME_STATES.MENU) {
        this.state.instrument.tiltAngle =
          Math.sin(this.state.totalTime * levelCfg.swellFreq) * levelCfg.swellDeg;
        if (Game.Rigs) {
          Game.Rigs.updateRigs(this.state, this.input, dt, levelCfg);
        }
        return;
      }

      if (this.state.phase !== GAME_STATES.PLAYING) {
        return;
      }

      this.state.elapsedTime += dt;

      if (this.state.completionBlockedTimer > 0) {
        this.state.completionBlockedTimer = Math.max(0, this.state.completionBlockedTimer - dt);
        if (this.state.completionBlockedTimer === 0) {
          this.state.completionBlockedMessage = '';
        }
      }

      // Update player smooth 4-way movement & collision detection
      const player = this.state.entities.player;
      if (player && Game.Player) {
        Game.Player.updatePlayer(player, this.input, dt);
      }

      // Update movable loads on the switchback paths
      if (Game.Loads) {
        Game.Loads.updateLoads(this.state, dt);
      }

      // Update inclinometer rigs & physically swinging plumb-bobs
      const prevScore = this.state.score;
      if (Game.Rigs) {
        Game.Rigs.updateRigs(this.state, this.input, dt, levelCfg);
      }
      if (this.state.score !== prevScore) {
        if (Game.Audio) Game.Audio.playBalanceChime();
        this.onStateChange(this.state);
      }

      // Sync central inclinometer dial to active rig when nearby, otherwise cove swell + player bias
      const activeRig = this.state.activeRigId
        ? this.state.entities.rigs.find((r) => r.id === this.state.activeRigId)
        : null;

      let targetTilt;
      if (activeRig) {
        targetTilt = activeRig.tiltAngle;
      } else {
        const baseSwell =
          Math.sin(this.state.elapsedTime * levelCfg.swellFreq) * (levelCfg.swellDeg * 0.65);
        const playerBias = player ? ((player.x - this.state.world.centerX) / this.state.world.centerX) * 6.5 : 0;
        targetTilt = baseSwell + playerBias;
      }
      this.state.instrument.tiltAngle += (targetTilt - this.state.instrument.tiltAngle) * Math.min(1, dt * 8);
    }
  }

  Game.GameEngine = GameEngine;
})(window.HalcyonGame);
