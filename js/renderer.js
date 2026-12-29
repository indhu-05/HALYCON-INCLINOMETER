/**
 * js/renderer.js
 * 2D HTML5 Canvas renderer with crisp devicePixelRatio scaling.
 * Draws the calibrated background stage, inclinometer reference dial,
 * and optional loop diagnostics overlay for Phase 1.
 */
window.HalcyonGame = window.HalcyonGame || {};

(function (Game) {
  'use strict';

  const { CANVAS, COLORS, GAME_STATES } = Game.Config;

  class Renderer {
    /**
     * @param {HTMLCanvasElement} canvas
     */
    constructor(canvas) {
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d');
      this.logicalWidth = CANVAS.WIDTH;
      this.logicalHeight = CANVAS.HEIGHT;
      this.dpr = 1;

      this._onResize = this.resize.bind(this);
      this.resize();
    }

    attachResizeListener() {
      window.addEventListener('resize', this._onResize);
    }

    detachResizeListener() {
      window.removeEventListener('resize', this._onResize);
    }

    /**
     * Keeps the internal backing buffer sharp on HiDPI screens while
     * letting all drawing code work in stable logical coordinates (960x540).
     */
    resize() {
      const rect = this.canvas.getBoundingClientRect();
      const rawDpr = window.devicePixelRatio || 1;
      this.dpr = Math.min(rawDpr, CANVAS.MAX_DPR);

      const pixelWidth = Math.round(this.logicalWidth * this.dpr);
      const pixelHeight = Math.round(this.logicalHeight * this.dpr);

      if (this.canvas.width !== pixelWidth || this.canvas.height !== pixelHeight) {
        this.canvas.width = pixelWidth;
        this.canvas.height = pixelHeight;
      }

      this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);

      // Record rendered CSS dimensions if needed later for pointer mapping
      this.displayWidth = rect.width || this.logicalWidth;
      this.displayHeight = rect.height || this.logicalHeight;
    }

    /**
     * Main per-frame render entry point.
     * @param {Object} state - Current game state object
     */
    render(state) {
      const ctx = this.ctx;
      const w = this.logicalWidth;
      const h = this.logicalHeight;

      ctx.clearRect(0, 0, w, h);

      this._drawBackground(ctx, w, h);
      this._drawGrid(ctx, w, h);
      this._drawInclinometerDial(ctx, state);
      this._drawCenterStatusBanner(ctx, state);

      if (state.showDiagnostics) {
        this._drawDiagnostics(ctx, state);
      }
    }

    _drawBackground(ctx, w, h) {
      const gradient = ctx.createLinearGradient(0, 0, 0, h);
      gradient.addColorStop(0, COLORS.BG_TOP);
      gradient.addColorStop(1, COLORS.BG_BOTTOM);
      ctx.fillStyle = gradient;
      ctx.fillRect(0, 0, w, h);

      // Subtle center glow behind the horizon reticle
      const radial = ctx.createRadialGradient(w / 2, h / 2, 20, w / 2, h / 2, 340);
      radial.addColorStop(0, 'rgba(86, 204, 242, 0.11)');
      radial.addColorStop(1, 'rgba(86, 204, 242, 0)');
      ctx.fillStyle = radial;
      ctx.fillRect(0, 0, w, h);
    }

    _drawGrid(ctx, w, h) {
      const minorStep = 40;
      const majorStep = 160;

      ctx.lineWidth = 1;

      // Minor grid
      ctx.beginPath();
      ctx.strokeStyle = COLORS.GRID_MINOR;
      for (let x = 0; x <= w; x += minorStep) {
        ctx.moveTo(x + 0.5, 0);
        ctx.lineTo(x + 0.5, h);
      }
      for (let y = 0; y <= h; y += minorStep) {
        ctx.moveTo(0, y + 0.5);
        ctx.lineTo(w, y + 0.5);
      }
      ctx.stroke();

      // Major cross-grid
      ctx.beginPath();
      ctx.strokeStyle = COLORS.GRID_MAJOR;
      for (let x = majorStep; x < w; x += majorStep) {
        ctx.moveTo(x + 0.5, 0);
        ctx.lineTo(x + 0.5, h);
      }
      for (let y = majorStep; y < h; y += majorStep) {
        ctx.moveTo(0, y + 0.5);
        ctx.lineTo(w, y + 0.5);
      }
      ctx.stroke();
    }

    _drawInclinometerDial(ctx, state) {
      const cx = state.world.centerX;
      const cy = state.world.centerY;
      const radius = 175;

      // Live subtle sweep ring pulse proves the requestAnimationFrame loop is active
      const pulse = 0.5 + 0.5 * Math.sin(state.totalTime * 2.2);

      ctx.save();
      ctx.translate(cx, cy);

      // Outer reference ring
      ctx.beginPath();
      ctx.arc(0, 0, radius, 0, Math.PI * 2);
      ctx.strokeStyle = COLORS.RING_OUTER;
      ctx.lineWidth = 1.5;
      ctx.stroke();

      // Inner subtle breathing ring
      ctx.beginPath();
      ctx.arc(0, 0, radius - 28, 0, Math.PI * 2);
      ctx.strokeStyle = `rgba(86, 204, 242, ${(0.12 + pulse * 0.14).toFixed(3)})`;
      ctx.lineWidth = 1;
      ctx.stroke();

      // Degree tick marks every 10°, emphasized every 30°
      for (let deg = -180; deg < 180; deg += 10) {
        const rad = (deg * Math.PI) / 180;
        const isCardinal = deg % 90 === 0;
        const isMajor = deg % 30 === 0;
        const inner = radius - (isCardinal ? 16 : isMajor ? 11 : 6);

        ctx.beginPath();
        ctx.moveTo(Math.cos(rad) * inner, Math.sin(rad) * inner);
        ctx.lineTo(Math.cos(rad) * radius, Math.sin(rad) * radius);
        ctx.strokeStyle = isCardinal ? COLORS.TICK_ACCENT : COLORS.TICK;
        ctx.lineWidth = isCardinal ? 2 : isMajor ? 1.5 : 1;
        ctx.stroke();
      }

      // Rotating horizon line driven by state.instrument.tiltAngle
      const tiltRad = (state.instrument.tiltAngle * Math.PI) / 180;
      ctx.save();
      ctx.rotate(tiltRad);

      ctx.beginPath();
      ctx.moveTo(-radius + 36, 0);
      ctx.lineTo(-24, 0);
      ctx.moveTo(24, 0);
      ctx.lineTo(radius - 36, 0);
      ctx.strokeStyle = COLORS.HORIZON;
      ctx.lineWidth = 2;
      ctx.stroke();

      // Small level wing chevrons
      ctx.beginPath();
      ctx.moveTo(-24, 0);
      ctx.lineTo(-14, 0);
      ctx.lineTo(-7, 7);
      ctx.lineTo(0, 0);
      ctx.lineTo(7, 7);
      ctx.lineTo(14, 0);
      ctx.lineTo(24, 0);
      ctx.strokeStyle = COLORS.TICK_ACCENT;
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.restore();

      // Center pivot dot
      ctx.beginPath();
      ctx.arc(0, 0, 3.5, 0, Math.PI * 2);
      ctx.fillStyle = COLORS.ACCENT_CYAN;
      ctx.fill();

      ctx.restore();
    }

    _drawCenterStatusBanner(ctx, state) {
      if (state.phase !== GAME_STATES.PLAYING) return;

      const cx = state.world.centerX;
      const bottomY = state.world.height - 46;

      ctx.save();
      ctx.textAlign = 'center';
      ctx.font = '600 13px "Cascadia Code", Consolas, monospace';
      ctx.fillStyle = COLORS.ACCENT_GREEN;
      ctx.fillText('● GAME LOOP RUNNING — PHASE 1 STAGE READY', cx, bottomY);

      ctx.font = '400 12px "Segoe UI", system-ui, sans-serif';
      ctx.fillStyle = COLORS.TEXT_MUTED;
      ctx.fillText('Ready for Phase 2 physics, entities, and inclinometer controls', cx, bottomY + 20);
      ctx.restore();
    }

    _drawDiagnostics(ctx, state) {
      const pad = 16;
      const boxW = 212;
      const boxH = 122;

      ctx.save();
      ctx.fillStyle = COLORS.PANEL_BG;
      ctx.strokeStyle = COLORS.PANEL_BORDER;
      ctx.lineWidth = 1;

      ctx.beginPath();
      ctx.roundRect(pad, pad, boxW, boxH, 8);
      ctx.fill();
      ctx.stroke();

      ctx.font = '600 11px "Cascadia Code", Consolas, monospace';
      ctx.fillStyle = COLORS.ACCENT_CYAN;
      ctx.textAlign = 'left';
      ctx.fillText('LOOP DIAGNOSTICS', pad + 12, pad + 21);

      ctx.font = '400 11px "Cascadia Code", Consolas, monospace';
      ctx.fillStyle = COLORS.TEXT_PRIMARY;
      const lines = [
        `STATE  : ${state.phase}`,
        `FPS    : ${state.fps}`,
        `DELTA  : ${(state.deltaTime * 1000).toFixed(2)} ms`,
        `FRAME  : ${state.frameCount}`,
        `TILT   : ${state.instrument.tiltAngle.toFixed(1)}°`,
      ];

      lines.forEach((line, index) => {
        ctx.fillText(line, pad + 12, pad + 42 + index * 16);
      });

      ctx.restore();
    }
  }

  Game.Renderer = Renderer;
})(window.HalcyonGame);
