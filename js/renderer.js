/**
 * js/renderer.js
 * 2D HTML5 Canvas renderer with crisp devicePixelRatio scaling.
 * Renders the tidepool ocean ambience, caustic light rays, rising micro-bubbles,
 * gentle horizon waves, and the pearl-and-seafoam inclinometer dial.
 */
window.HalcyonGame = window.HalcyonGame || {};

(function (Game) {
  'use strict';

  const { CANVAS, COLORS, GAME_STATES } = Game.Config;

  function createBubbles(count) {
    const bubbles = [];
    for (let i = 0; i < count; i += 1) {
      bubbles.push({
        x: ((i * 197 + 73) % CANVAS.WIDTH),
        y: ((i * 131 + 41) % CANVAS.HEIGHT),
        radius: 2 + (i % 5) * 1.4,
        speed: 14 + (i % 7) * 5.5,
        swayAmp: 6 + (i % 4) * 4,
        swayFreq: 0.6 + (i % 5) * 0.22,
        phase: i * 1.3,
      });
    }
    return bubbles;
  }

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
      this.bubbles = createBubbles(22);

      this._onResize = this.resize.bind(this);
      this.resize();
    }

    attachResizeListener() {
      window.addEventListener('resize', this._onResize);
    }

    detachResizeListener() {
      window.removeEventListener('resize', this._onResize);
    }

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
      this.displayWidth = rect.width || this.logicalWidth;
      this.displayHeight = rect.height || this.logicalHeight;
    }

    render(state) {
      const ctx = this.ctx;
      const w = this.logicalWidth;
      const h = this.logicalHeight;

      ctx.clearRect(0, 0, w, h);

      this._drawOceanBackdrop(ctx, w, h, state);
      this._drawCausticRays(ctx, w, h, state.totalTime);
      this._drawGrid(ctx, w, h);
      this._drawWaves(ctx, w, h, state.totalTime);
      this._drawBubbles(ctx, w, h, state.totalTime);
      this._drawInclinometerDial(ctx, state);
      this._drawPlayingHudHint(ctx, state);

      if (state.showDiagnostics) {
        this._drawDiagnostics(ctx, state);
      }
    }

    _drawOceanBackdrop(ctx, w, h, state) {
      const gradient = ctx.createLinearGradient(0, 0, 0, h);
      gradient.addColorStop(0, COLORS.BG_TOP);
      gradient.addColorStop(0.55, COLORS.BG_MID);
      gradient.addColorStop(1, COLORS.BG_BOTTOM);
      ctx.fillStyle = gradient;
      ctx.fillRect(0, 0, w, h);

      // Sunlit tidepool surface shimmer centered near top
      const shimmerShift = Math.sin(state.totalTime * 0.45) * 40;
      const sunGlow = ctx.createRadialGradient(w * 0.5 + shimmerShift, -20, 20, w * 0.5, 40, 440);
      sunGlow.addColorStop(0, 'rgba(92, 225, 230, 0.22)');
      sunGlow.addColorStop(0.45, 'rgba(46, 196, 182, 0.09)');
      sunGlow.addColorStop(1, 'rgba(4, 27, 36, 0)');
      ctx.fillStyle = sunGlow;
      ctx.fillRect(0, 0, w, h);

      // Subtle warm sea-glass glow behind the dial center
      const levelCfg = Game.State.getLevelConfig(state.level);
      const dialGlow = ctx.createRadialGradient(w / 2, h / 2, 18, w / 2, h / 2, 280);
      dialGlow.addColorStop(0, `${levelCfg.accent}1f`);
      dialGlow.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = dialGlow;
      ctx.fillRect(0, 0, w, h);
    }

    _drawCausticRays(ctx, w, h, t) {
      ctx.save();
      for (let i = 0; i < 5; i += 1) {
        const baseX = (i + 0.5) * (w / 5) + Math.sin(t * 0.35 + i * 1.4) * 32;
        const spreadTop = 26 + (i % 2) * 14;
        const spreadBottom = 95 + (i % 3) * 28;
        const drift = Math.cos(t * 0.28 + i) * 36;

        const rayGrad = ctx.createLinearGradient(baseX, 0, baseX + drift, h * 0.85);
        rayGrad.addColorStop(0, 'rgba(184, 242, 230, 0.085)');
        rayGrad.addColorStop(0.6, 'rgba(92, 225, 230, 0.025)');
        rayGrad.addColorStop(1, 'rgba(92, 225, 230, 0)');

        ctx.fillStyle = rayGrad;
        ctx.beginPath();
        ctx.moveTo(baseX - spreadTop, 0);
        ctx.lineTo(baseX + spreadTop, 0);
        ctx.lineTo(baseX + spreadBottom + drift, h * 0.9);
        ctx.lineTo(baseX - spreadBottom + drift, h * 0.9);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
    }

    _drawGrid(ctx, w, h) {
      const minorStep = 48;
      const majorStep = 192;

      ctx.lineWidth = 1;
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

    _drawWaves(ctx, w, h, t) {
      const layers = [
        { baseY: h - 78, amp: 12, freq: 0.0085, speed: 0.7, fill: COLORS.WAVE_BACK },
        { baseY: h - 46, amp: 9, freq: 0.012, speed: -0.95, fill: COLORS.WAVE_FRONT },
      ];

      ctx.save();
      layers.forEach((layer) => {
        ctx.beginPath();
        ctx.moveTo(0, h);
        for (let x = 0; x <= w; x += 24) {
          const y = layer.baseY + Math.sin(x * layer.freq + t * layer.speed) * layer.amp;
          ctx.lineTo(x, y);
        }
        ctx.lineTo(w, h);
        ctx.closePath();
        ctx.fillStyle = layer.fill;
        ctx.fill();
      });
      ctx.restore();
    }

    _drawBubbles(ctx, w, h, t) {
      ctx.save();
      for (let i = 0; i < this.bubbles.length; i += 1) {
        const b = this.bubbles[i];
        const y = ((b.y - t * b.speed) % (h + 24) + (h + 24)) % (h + 24) - 12;
        const x = b.x + Math.sin(t * b.swayFreq + b.phase) * b.swayAmp;

        ctx.beginPath();
        ctx.arc(x, y, b.radius, 0, Math.PI * 2);
        ctx.fillStyle = COLORS.BUBBLE_FILL;
        ctx.fill();
        ctx.strokeStyle = COLORS.BUBBLE_STROKE;
        ctx.lineWidth = 0.8;
        ctx.stroke();
      }
      ctx.restore();
    }

    _drawInclinometerDial(ctx, state) {
      const cx = state.world.centerX;
      const cy = state.world.centerY;
      const radius = 178;
      const levelCfg = Game.State.getLevelConfig(state.level);
      const pulse = 0.5 + 0.5 * Math.sin(state.totalTime * 2.0);

      ctx.save();
      ctx.translate(cx, cy);

      // Soft translucent dial backing
      ctx.beginPath();
      ctx.arc(0, 0, radius, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(4, 29, 38, 0.32)';
      ctx.fill();

      // Outer sea-glass bezel ring
      ctx.beginPath();
      ctx.arc(0, 0, radius, 0, Math.PI * 2);
      ctx.strokeStyle = COLORS.RING_OUTER;
      ctx.lineWidth = 1.75;
      ctx.stroke();

      // Inner pulsing tidepool ring tinted by selected level accent
      ctx.beginPath();
      ctx.arc(0, 0, radius - 26, 0, Math.PI * 2);
      ctx.strokeStyle = `${levelCfg.accent}`;
      ctx.globalAlpha = 0.16 + pulse * 0.18;
      ctx.lineWidth = 1.25;
      ctx.stroke();
      ctx.globalAlpha = 1;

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
        ctx.lineWidth = isCardinal ? 2 : isMajor ? 1.4 : 1;
        ctx.stroke();
      }

      // Rotating horizon line driven by state.instrument.tiltAngle
      const tiltRad = (state.instrument.tiltAngle * Math.PI) / 180;
      ctx.save();
      ctx.rotate(tiltRad);

      // Gentle liquid water level arc inside lower half of dial
      ctx.save();
      ctx.beginPath();
      ctx.arc(0, 0, radius - 34, 0, Math.PI * 2);
      ctx.clip();
      ctx.fillStyle = `${levelCfg.accent}18`;
      ctx.fillRect(-radius, 0, radius * 2, radius);
      ctx.restore();

      ctx.beginPath();
      ctx.moveTo(-radius + 36, 0);
      ctx.lineTo(-26, 0);
      ctx.moveTo(26, 0);
      ctx.lineTo(radius - 36, 0);
      ctx.strokeStyle = levelCfg.accent;
      ctx.lineWidth = 2.2;
      ctx.stroke();

      // Sunlit brass-gold center horizon chevron
      ctx.beginPath();
      ctx.moveTo(-26, 0);
      ctx.lineTo(-14, 0);
      ctx.lineTo(-7, 7);
      ctx.lineTo(0, 0);
      ctx.lineTo(7, 7);
      ctx.lineTo(14, 0);
      ctx.lineTo(26, 0);
      ctx.strokeStyle = COLORS.ACCENT_GOLD;
      ctx.lineWidth = 2.2;
      ctx.stroke();

      ctx.restore();

      // Center pearl pivot dot
      ctx.beginPath();
      ctx.arc(0, 0, 4, 0, Math.PI * 2);
      ctx.fillStyle = COLORS.TEXT_PRIMARY;
      ctx.fill();
      ctx.beginPath();
      ctx.arc(0, 0, 7.5, 0, Math.PI * 2);
      ctx.strokeStyle = `${levelCfg.accent}88`;
      ctx.lineWidth = 1;
      ctx.stroke();

      ctx.restore();
    }

    _drawPlayingHudHint(ctx, state) {
      if (state.phase !== GAME_STATES.PLAYING) return;

      const levelCfg = Game.State.getLevelConfig(state.level);
      const cx = state.world.centerX;

      ctx.save();
      ctx.textAlign = 'center';

      ctx.font = '600 12px "Cascadia Code", Consolas, monospace';
      ctx.fillStyle = levelCfg.accent;
      ctx.fillText(
        `DEPTH ${levelCfg.depth}  •  ${levelCfg.name.toUpperCase()}  •  ${levelCfg.difficulty.toUpperCase()}`,
        cx,
        42
      );

      ctx.font = '600 12px "Cascadia Code", Consolas, monospace';
      ctx.fillStyle = COLORS.TEXT_PRIMARY;
      ctx.fillText(`TILT ${state.instrument.tiltAngle.toFixed(1)}°`, cx, state.world.height - 52);

      ctx.font = '400 12px "Segoe UI", system-ui, sans-serif';
      ctx.fillStyle = COLORS.TEXT_MUTED;
      ctx.fillText(
        'Tidepool stage & UI active — ready for Phase 3 gameplay mechanics',
        cx,
        state.world.height - 30
      );
      ctx.restore();
    }

    _drawDiagnostics(ctx, state) {
      const pad = 16;
      const boxW = 216;
      const boxH = 122;

      ctx.save();
      ctx.fillStyle = COLORS.PANEL_BG;
      ctx.strokeStyle = COLORS.PANEL_BORDER;
      ctx.lineWidth = 1;

      ctx.beginPath();
      ctx.roundRect(pad, pad, boxW, boxH, 10);
      ctx.fill();
      ctx.stroke();

      ctx.font = '600 11px "Cascadia Code", Consolas, monospace';
      ctx.fillStyle = COLORS.ACCENT_SEAFOAM;
      ctx.textAlign = 'left';
      ctx.fillText('LOOP DIAGNOSTICS', pad + 12, pad + 21);

      ctx.font = '400 11px "Cascadia Code", Consolas, monospace';
      ctx.fillStyle = COLORS.TEXT_PRIMARY;
      const lines = [
        `STATE  : ${state.phase}`,
        `LEVEL  : ${state.level}`,
        `FPS    : ${state.fps}`,
        `DELTA  : ${(state.deltaTime * 1000).toFixed(2)} ms`,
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
