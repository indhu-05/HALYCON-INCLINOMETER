/**
 * js/renderer.js
 * 2D HTML5 Canvas renderer with crisp devicePixelRatio scaling.
 * Composites the layered sheltered cove environment beneath a refined,
 * translucent sea-glass inclinometer dial and optional diagnostics overlay.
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
      this.scenery = new Game.CoveScenery();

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
      const levelCfg = Game.State.getLevelConfig(state.level);

      ctx.clearRect(0, 0, w, h);

      // 1. Layered sheltered cove environment (sky, cliffs, path, ocean, rocks, tidepools)
      this.scenery.render(ctx, state, levelCfg);

      // 1b. Receding moon-tide water areas, eddies & blocked path barriers
      if (Game.Tides) {
        Game.Tides.drawTidesAndEddies(ctx, state, levelCfg);
      }

      // 2. Subtle edge vignette so HUD & center instrument read effortlessly
      this._drawSoftVignette(ctx, w, h);

      // 3. Refined translucent inclinometer dial (more prominent during active play)
      this._drawInclinometerDial(ctx, state, levelCfg);

      // 4. Optional collider debug overlay (toggled with I key / Diagnostics button)
      if (state.showDiagnostics && Game.Collision) {
        Game.Collision.drawDebugColliders(ctx, state.entities.player);
      }

      // 5. Depth-sorted inclinometer rigs & player explorer
      const drawables = [];
      const rigs = state.entities.rigs || [];
      const alertUnbalanced = state.completionBlockedTimer > 0;
      if (Game.Rigs) {
        rigs.forEach((rig) => {
          drawables.push({
            y: rig.y,
            draw: () =>
              Game.Rigs.drawRig(
                ctx,
                rig,
                state.activeRigId === rig.id,
                state.totalTime,
                levelCfg,
                alertUnbalanced
              ),
          });
        });
      }
      if (state.entities.player && Game.Player) {
        drawables.push({
          y: state.entities.player.y,
          draw: () => Game.Player.drawPlayer(ctx, state.entities.player, state.totalTime, levelCfg),
        });
      }
      const loads = state.entities.loads || [];
      if (Game.Loads) {
        loads.forEach((load) => {
          drawables.push({
            y: load.y,
            draw: () => Game.Loads.drawLoad(ctx, load, state.totalTime),
          });
        });
      }
      drawables.sort((a, b) => a.y - b.y);
      drawables.forEach((item) => item.draw());

      // 6. Live Rig Balance Status panel & contextual in-canvas play pills
      if (Game.Rigs) {
        Game.Rigs.drawRigStatusPanel(ctx, state, levelCfg);
      }
      this._drawPlayingHudHint(ctx, state, levelCfg);

      // 7. Optional loop diagnostics overlay
      if (state.showDiagnostics) {
        this._drawDiagnostics(ctx, state);
      }
    }

    _drawSoftVignette(ctx, w, h) {
      const vig = ctx.createRadialGradient(w / 2, h * 0.48, 220, w / 2, h * 0.5, 620);
      vig.addColorStop(0, 'rgba(0, 0, 0, 0)');
      vig.addColorStop(1, 'rgba(3, 18, 24, 0.34)');
      ctx.fillStyle = vig;
      ctx.fillRect(0, 0, w, h);
    }

    _drawInclinometerDial(ctx, state, levelCfg) {
      const cx = state.world.centerX;
      const cy = state.world.centerY - 26; // Align horizon delicately with the cove sea horizon
      const radius = state.phase === GAME_STATES.MENU ? 156 : 150;
      const baseAlpha = state.phase === GAME_STATES.MENU ? 0.55 : 0.96;
      const pulse = 0.5 + 0.5 * Math.sin(state.totalTime * 2.0);

      ctx.save();
      ctx.translate(cx, cy);
      ctx.globalAlpha = baseAlpha;

      // Translucent sea-glass dial backdrop so cove scenery stays clearly visible
      ctx.beginPath();
      ctx.arc(0, 0, radius, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(4, 28, 38, 0.24)';
      ctx.fill();

      // Outer bezel ring
      ctx.beginPath();
      ctx.arc(0, 0, radius, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(238, 249, 248, 0.42)';
      ctx.lineWidth = 1.6;
      ctx.stroke();

      const activeRig = state.activeRigId
        ? (state.entities.rigs || []).find((r) => r.id === state.activeRigId)
        : null;
      const activeStatus = activeRig && Game.Rigs ? Game.Rigs.getRigStatus(activeRig) : null;
      const dialAccent = activeStatus ? activeStatus.color : levelCfg.accent;

      // Inner tidepool ring pulse (GREEN balanced / RED unbalanced when near a rig)
      ctx.beginPath();
      ctx.arc(0, 0, radius - 22, 0, Math.PI * 2);
      ctx.strokeStyle = dialAccent;
      ctx.globalAlpha = baseAlpha * (0.24 + pulse * 0.24);
      ctx.lineWidth = activeStatus ? 2.0 : 1.25;
      ctx.stroke();
      ctx.globalAlpha = baseAlpha;

      // Degree tick marks every 10°, emphasized every 30°
      for (let deg = -180; deg < 180; deg += 10) {
        const rad = (deg * Math.PI) / 180;
        const isCardinal = deg % 90 === 0;
        const isMajor = deg % 30 === 0;
        const inner = radius - (isCardinal ? 14 : isMajor ? 10 : 5);

        ctx.beginPath();
        ctx.moveTo(Math.cos(rad) * inner, Math.sin(rad) * inner);
        ctx.lineTo(Math.cos(rad) * radius, Math.sin(rad) * radius);
        ctx.strokeStyle = isCardinal ? COLORS.TICK_ACCENT : 'rgba(238, 249, 248, 0.65)';
        ctx.lineWidth = isCardinal ? 2 : isMajor ? 1.4 : 1;
        ctx.stroke();
      }

      // Rotating horizon indicator driven by state.instrument.tiltAngle
      const tiltRad = (state.instrument.tiltAngle * Math.PI) / 180;
      ctx.save();
      ctx.rotate(tiltRad);

      ctx.save();
      ctx.beginPath();
      ctx.arc(0, 0, radius - 28, 0, Math.PI * 2);
      ctx.clip();
      ctx.fillStyle = `${levelCfg.accent}1f`;
      ctx.fillRect(-radius, 0, radius * 2, radius);
      ctx.restore();

      ctx.beginPath();
      ctx.moveTo(-radius + 30, 0);
      ctx.lineTo(-24, 0);
      ctx.moveTo(24, 0);
      ctx.lineTo(radius - 30, 0);
      ctx.strokeStyle = dialAccent;
      ctx.lineWidth = 2.4;
      ctx.stroke();

      // Sunlit brass-gold center horizon chevron
      ctx.beginPath();
      ctx.moveTo(-24, 0);
      ctx.lineTo(-13, 0);
      ctx.lineTo(-7, 6.5);
      ctx.lineTo(0, 0);
      ctx.lineTo(7, 6.5);
      ctx.lineTo(13, 0);
      ctx.lineTo(24, 0);
      ctx.strokeStyle = COLORS.ACCENT_GOLD;
      ctx.lineWidth = 2.3;
      ctx.stroke();

      ctx.restore();

      // Center pearl pivot
      ctx.beginPath();
      ctx.arc(0, 0, 3.8, 0, Math.PI * 2);
      ctx.fillStyle = COLORS.TEXT_PRIMARY;
      ctx.fill();
      ctx.beginPath();
      ctx.arc(0, 0, 7, 0, Math.PI * 2);
      ctx.strokeStyle = `${levelCfg.accent}aa`;
      ctx.lineWidth = 1.1;
      ctx.stroke();

      ctx.restore();
    }

    _drawPlayingHudHint(ctx, state, levelCfg) {
      if (state.phase !== GAME_STATES.PLAYING) return;

      const cx = state.world.centerX;

      ctx.save();
      ctx.textAlign = 'center';

      // Top zone pill inside the cove sky
      const pillW = 310;
      const pillH = 28;
      ctx.fillStyle = 'rgba(4, 24, 33, 0.62)';
      ctx.strokeStyle = `${levelCfg.accent}66`;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.roundRect(cx - pillW / 2, 16, pillW, pillH, 999);
      ctx.fill();
      ctx.stroke();

      ctx.font = '600 11.5px "JetBrains Mono", "Cascadia Code", Consolas, monospace';
      ctx.fillStyle = levelCfg.accent;
      ctx.fillText(
        `DEPTH ${levelCfg.depth}  •  ${levelCfg.name.toUpperCase()}  •  ${levelCfg.difficulty.toUpperCase()}`,
        cx,
        34
      );

      // Subtle tilt & plumb-bob readout nestled cleanly over the lower cove shore
      const activeRig = state.activeRigId
        ? (state.entities.rigs || []).find((r) => r.id === state.activeRigId)
        : null;
      const activeStatus = activeRig && Game.Rigs ? Game.Rigs.getRigStatus(activeRig) : null;

      const readoutW = activeRig ? 268 : 158;
      const readoutH = 28;
      const readoutY = state.world.height - 46;
      ctx.fillStyle = 'rgba(4, 24, 33, 0.78)';
      ctx.strokeStyle = activeStatus ? activeStatus.color : 'rgba(184, 242, 230, 0.28)';
      ctx.lineWidth = activeStatus ? 1.4 : 1;
      ctx.beginPath();
      ctx.roundRect(cx - readoutW / 2, readoutY, readoutW, readoutH, 999);
      ctx.fill();
      ctx.stroke();

      ctx.font = '600 11.5px "JetBrains Mono", "Cascadia Code", Consolas, monospace';
      ctx.fillStyle = activeStatus ? activeStatus.color : COLORS.TEXT_PRIMARY;
      const readoutLabel = activeRig
        ? `${activeRig.id}  TILT ${activeRig.tiltAngle.toFixed(1)}°  BOB ${activeRig.bobAngle.toFixed(1)}°  ${activeStatus.label}`
        : `TILT ${state.instrument.tiltAngle.toFixed(1)}°`;
      ctx.fillText(readoutLabel, cx, readoutY + 18);

      ctx.restore();
    }

    _drawDiagnostics(ctx, state) {
      const pad = 16;
      const boxW = 224;
      const boxH = 152;
      const p = state.entities.player;

      ctx.save();
      ctx.fillStyle = COLORS.PANEL_BG;
      ctx.strokeStyle = COLORS.PANEL_BORDER;
      ctx.lineWidth = 1;

      ctx.beginPath();
      ctx.roundRect(pad, pad, boxW, boxH, 10);
      ctx.fill();
      ctx.stroke();

      ctx.font = '600 11px "JetBrains Mono", "Cascadia Code", Consolas, monospace';
      ctx.fillStyle = COLORS.ACCENT_SEAFOAM;
      ctx.textAlign = 'left';
      ctx.fillText('LOOP & COLLISION DEBUG', pad + 12, pad + 21);

      ctx.font = '400 11px "JetBrains Mono", "Cascadia Code", Consolas, monospace';
      ctx.fillStyle = COLORS.TEXT_PRIMARY;
      const posText = p ? `${Math.round(p.x)}, ${Math.round(p.y)}` : '--';
      const hitText = p ? `${p.collisionCount}${p.isColliding ? ' (HIT)' : ''}` : '0';
      const terrainText = p ? (p.inWater ? 'WATER' : 'SHORE') : '--';
      const lines = [
        `STATE  : ${state.phase}`,
        `FPS    : ${state.fps}`,
        `TILT   : ${state.instrument.tiltAngle.toFixed(1)}°`,
        `PLAYER : ${posText}`,
        `ZONE   : ${terrainText}`,
        `HITS   : ${hitText}`,
        `DELTA  : ${(state.deltaTime * 1000).toFixed(2)} ms`,
      ];

      lines.forEach((line, index) => {
        ctx.fillText(line, pad + 12, pad + 42 + index * 16);
      });

      ctx.restore();
    }
  }

  Game.Renderer = Renderer;
})(window.HalcyonGame);
