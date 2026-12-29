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
      this._onPointerDown = this._handlePointerDown.bind(this);
      this._onPointerMove = this._handlePointerMove.bind(this);
      this._onPointerUp = this._handlePointerUp.bind(this);
      this._canvas = null;
      this._logicalWidth = 960;
      this._logicalHeight = 540;
    }

    attach() {
      window.addEventListener('keydown', this._onKeyDown);
      window.addEventListener('keyup', this._onKeyUp);
      window.addEventListener('blur', this._onBlur);
      window.addEventListener('pointerup', this._onPointerUp);
    }

    attachCanvasPointer(canvas, logicalWidth, logicalHeight) {
      this._canvas = canvas;
      this._logicalWidth = logicalWidth;
      this._logicalHeight = logicalHeight;
      canvas.addEventListener('pointerdown', this._onPointerDown);
      canvas.addEventListener('pointermove', this._onPointerMove);
    }

    detach() {
      window.removeEventListener('keydown', this._onKeyDown);
      window.removeEventListener('keyup', this._onKeyUp);
      window.removeEventListener('blur', this._onBlur);
      window.removeEventListener('pointerup', this._onPointerUp);
      if (this._canvas) {
        this._canvas.removeEventListener('pointerdown', this._onPointerDown);
        this._canvas.removeEventListener('pointermove', this._onPointerMove);
        this._canvas = null;
      }
      this.pressedKeys.clear();
      this.pointer.isDown = false;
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

    isTiltLeftDown() {
      return this.isKeyDown('KeyQ');
    }

    isTiltRightDown() {
      return this.isKeyDown('KeyE');
    }

    isAutoLevelDown() {
      return this.isKeyDown('Space');
    }

    _updatePointerCoords(event) {
      if (!this._canvas) return;
      const rect = this._canvas.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      this.pointer.x = ((event.clientX - rect.left) / rect.width) * this._logicalWidth;
      this.pointer.y = ((event.clientY - rect.top) / rect.height) * this._logicalHeight;
    }

    _handlePointerDown(event) {
      this._updatePointerCoords(event);
      this.pointer.isDown = true;
    }

    _handlePointerMove(event) {
      this._updatePointerCoords(event);
    }

    _handlePointerUp() {
      this.pointer.isDown = false;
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
      } else if (code === 'Enter' && !isInteractiveElement && this.actions.onConfirm) {
        this.actions.onConfirm('Enter');
      } else if (code === 'Space' && !isInteractiveElement && this.actions.onConfirm) {
        this.actions.onConfirm('Space');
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
