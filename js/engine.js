/**
 * js/engine.js
 * Core game loop and lifecycle controller (start, pause, resume, restart, stop).
 */
window.HalcyonGame = window.HalcyonGame || {};

(function (Game) {
  'use strict';

  const { LOOP, GAME_STATES } = Game.Config;

  class GameEngine {
    /**
     * @param {Object} options
     * @param {Object} options.state - Shared game state object
     * @param {Game.Renderer} options.renderer
     * @param {Game.InputManager} options.input
     * @param {Function} [options.onStateChange] - Notified when UI/HUD should sync
     */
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

    toggleDiagnostics() {
      this.state.showDiagnostics = !this.state.showDiagnostics;
      this.onStateChange(this.state);
    }

    /**
     * One iteration of the requestAnimationFrame game loop.
     * @param {number} timestamp
     */
    _tick(timestamp) {
      if (!this._isRunning) return;

      const rawDt = (timestamp - this._lastTimestamp) / 1000;
      this._lastTimestamp = timestamp;

      // Clamp delta time so switching browser tabs never causes unstable updates
      const dt = Math.min(Math.max(rawDt, 0), LOOP.MAX_DELTA_SECONDS);

      this.state.deltaTime = dt;
      this.state.totalTime += dt;
      this.state.frameCount += 1;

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

    /**
     * Game simulation update step.
     * Phase 1 tracks active elapsed time; Phase 2 will add physics & entities here.
     * @param {number} dt - Clamped delta time in seconds
     */
    _update(dt) {
      if (this.state.phase !== GAME_STATES.PLAYING) {
        return;
      }

      this.state.elapsedTime += dt;

      // Example Phase 2 hook:
      // const axis = this.input.getHorizontalAxis();
      // Update player/inclinometer tilt, obstacles, collisions, and score here.
    }
  }

  Game.GameEngine = GameEngine;
})(window.HalcyonGame);
