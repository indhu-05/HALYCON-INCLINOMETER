/**
 * js/input.js
 * Lightweight keyboard & pointer input manager.
 */
window.HalcyonGame = window.HalcyonGame || {};

(function (Game) {
  'use strict';

  const PREVENT_DEFAULT_CODES = new Set([
    'ArrowUp',
    'ArrowDown',
    'ArrowLeft',
    'ArrowRight',
    'Space',
  ]);

  class InputManager {
    /**
     * @param {Object} [actions]
     * @param {Function} [actions.onTogglePause]
     * @param {Function} [actions.onEscape]
     * @param {Function} [actions.onConfirm]
     * @param {Function} [actions.onToggleDiagnostics]
     */
    constructor(actions = {}) {
      this.actions = actions;
      this.pressedKeys = new Set();
      this.pointer = { x: 0, y: 0, isDown: false };

      this._onKeyDown = this._handleKeyDown.bind(this);
      this._onKeyUp = this._handleKeyUp.bind(this);
      this._onBlur = this._handleBlur.bind(this);
    }

    attach() {
      window.addEventListener('keydown', this._onKeyDown);
      window.addEventListener('keyup', this._onKeyUp);
      window.addEventListener('blur', this._onBlur);
    }

    detach() {
      window.removeEventListener('keydown', this._onKeyDown);
      window.removeEventListener('keyup', this._onKeyUp);
      window.removeEventListener('blur', this._onBlur);
      this.pressedKeys.clear();
    }

    isKeyDown(code) {
      return this.pressedKeys.has(code);
    }

    getHorizontalAxis() {
      const left = this.isKeyDown('ArrowLeft') || this.isKeyDown('KeyA');
      const right = this.isKeyDown('ArrowRight') || this.isKeyDown('KeyD');
      if (left === right) return 0;
      return right ? 1 : -1;
    }

    getVerticalAxis() {
      const up = this.isKeyDown('ArrowUp') || this.isKeyDown('KeyW');
      const down = this.isKeyDown('ArrowDown') || this.isKeyDown('KeyS');
      if (up === down) return 0;
      return down ? 1 : -1;
    }

    /**
     * Normalized 4-directional movement vector for smooth player controls.
     */
    getMovementVector() {
      let x = this.getHorizontalAxis();
      let y = this.getVerticalAxis();
      if (x !== 0 && y !== 0) {
        const inv = 1 / Math.SQRT2;
        x *= inv;
        y *= inv;
      }
      return { x, y };
    }

    _handleKeyDown(event) {
      const { code, repeat, target } = event;
      const isInteractiveElement =
        target && (target.tagName === 'BUTTON' || target.tagName === 'INPUT' || target.tagName === 'SELECT');

      if (PREVENT_DEFAULT_CODES.has(code) && !(code === 'Space' && isInteractiveElement)) {
        event.preventDefault();
      }

      this.pressedKeys.add(code);

      if (repeat) return;

      if (code === 'Escape') {
        if (this.actions.onEscape) {
          this.actions.onEscape();
        } else if (this.actions.onTogglePause) {
          this.actions.onTogglePause();
        }
      } else if (code === 'KeyP' && this.actions.onTogglePause) {
        this.actions.onTogglePause();
      } else if ((code === 'Enter' || code === 'Space') && !isInteractiveElement && this.actions.onConfirm) {
        this.actions.onConfirm();
      } else if (code === 'KeyI' && this.actions.onToggleDiagnostics) {
        this.actions.onToggleDiagnostics();
      }
    }

    _handleKeyUp(event) {
      this.pressedKeys.delete(event.code);
    }

    _handleBlur() {
      this.pressedKeys.clear();
      this.pointer.isDown = false;
    }
  }

  Game.InputManager = InputManager;
})(window.HalcyonGame);
