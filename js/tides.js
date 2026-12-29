/**
 * js/tides.js
 * Receding moon-tide cycle, swirling cove eddies, changing tidewater areas,
 * and visible blocked coastal path barriers during high tide.
 */
window.HalcyonGame = window.HalcyonGame || {};

(function (Game) {
  'use strict';

  const { TIDES, GAME_STATES } = Game.Config;

  const EDDIES = Object.freeze([
    Object.freeze({ id: 'EDDY-W', x: 318, y: 294, r: 42, dir: 1 }),
    Object.freeze({ id: 'EDDY-E', x: 642, y: 292, r: 44, dir: -1 }),
    Object.freeze({ id: 'EDDY-C', x: 480, y: 346, r: 34, dir: 1 }),
  ]);

  // Low-lying coastal path segments that flood & become visibly blocked at high tide
  const TIDAL_PATH_GATES = Object.freeze([
    Object.freeze({ id: 'WEST PATH', x: 248, y: 340, w: 68, h: 32 }),
    Object.freeze({ id: 'EAST PATH', x: 706, y: 334, w: 68, h: 32 }),
  ]);

  function createTideState() {
    return {
      level: 0.72,          // 0.0 = Low Tide (receded), 1.0 = High Tide (flooded)
      phaseLabel: 'RECEDING',
      blockedPaths: [],
    };
  }

  function updateTides(state, dt, levelCfg) {
    if (!state.tides) {
      state.tides = createTideState();
    }

    const speed = TIDES.CYCLE_SPEED * (1 + ((levelCfg ? levelCfg.id : 1) - 1) * 0.12);
    const wave = Math.cos(state.totalTime * speed);
    const dWave = -Math.sin(state.totalTime * speed);

    state.tides.level = 0.5 + 0.45 * wave; // Oscillates between 0.05 and 0.95
    state.tides.phaseLabel = dWave < 0 ? 'RECEDING' : 'RISING';

    const isFlooded = state.tides.level >= TIDES.BLOCK_THRESHOLD;
    state.tides.blockedPaths = isFlooded ? TIDAL_PATH_GATES.map((g) => g.id) : [];

    if (state.phase !== GAME_STATES.PLAYING) return;

    const player = state.entities.player;
    if (!player) return;

    // 1. Swirling moon-tide eddy currents
    for (let i = 0; i < EDDIES.length; i += 1) {
      const eddy = EDDIES[i];
      const dx = player.x - eddy.x;
      const dy = player.y - eddy.y;
      const dist = Math.hypot(dx, dy);

      if (dist < eddy.r + player.radius && dist > 1) {
        const strength = (1 - dist / (eddy.r + player.radius)) * TIDES.EDDY_PUSH_STRENGTH;
        // Tangential swirl + slight inward pull
        const tx = (-dy / dist) * eddy.dir;
        const ty = (dx / dist) * eddy.dir;
        player.vx += tx * strength * dt;
        player.vy += ty * strength * dt;
      }
    }

    // 2. Block flooded coastal path gates when tide is high
    if (isFlooded) {
      for (let i = 0; i < TIDAL_PATH_GATES.length; i += 1) {
        const gate = TIDAL_PATH_GATES[i];
        const halfW = gate.w / 2;
        const halfH = gate.h / 2;
        const closestX = Math.max(gate.x - halfW, Math.min(player.x, gate.x + halfW));
        const closestY = Math.max(gate.y - halfH, Math.min(player.y, gate.y + halfH));
        const dx = player.x - closestX;
        const dy = player.y - closestY;
        const distSq = dx * dx + dy * dy;

        if (distSq < player.radius * player.radius) {
          const dist = Math.sqrt(distSq) || 0.0001;
          const nx = dx / dist;
          const ny = dy / dist;
          const overlap = player.radius - dist;
          player.x += nx * overlap;
          player.y += ny * overlap;
          player.isColliding = true;
        }
      }
    }
  }

  function drawTidesAndEddies(ctx, state, levelCfg) {
    if (!state.tides) return;

    const t = state.totalTime;
    const tide = state.tides.level;
    const isFlooded = tide >= TIDES.BLOCK_THRESHOLD;

    ctx.save();

    // 1. Changing tidewater area along the cove shoreline
    const advanceY = 336 + tide * 26;
    const tideGrad = ctx.createLinearGradient(0, 316, 0, advanceY + 14);
    tideGrad.addColorStop(0, 'rgba(46, 196, 182, 0.0)');
    tideGrad.addColorStop(0.65, 'rgba(46, 196, 182, 0.16)');
    tideGrad.addColorStop(1, 'rgba(218, 250, 246, 0.28)');

    ctx.fillStyle = tideGrad;
    ctx.beginPath();
    ctx.moveTo(90, 316);
    ctx.lineTo(870, 316);
    ctx.lineTo(870, advanceY);
    ctx.bezierCurveTo(640, advanceY + 8, 320, advanceY + 8, 90, advanceY);
    ctx.closePath();
    ctx.fill();

    // 1b. Moving tidepool areas & eddy-blocked center route on Levels 4 & 7
    if (levelCfg && (levelCfg.id === 4 || levelCfg.id === 7)) {
      const shiftX = Math.sin(t * 0.65) * 44;
      const shiftY = Math.cos(t * 0.5) * 14;
      const poolR = 38 + tide * 14;

      [
        { x: 380 + shiftX, y: 446 + shiftY },
        { x: 580 - shiftX, y: 442 - shiftY },
      ].forEach((mp) => {
        ctx.fillStyle = 'rgba(28, 140, 150, 0.24)';
        ctx.strokeStyle = 'rgba(176, 238, 236, 0.45)';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.ellipse(mp.x, mp.y, poolR, poolR * 0.48, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      });

      // Alternate path cue above the eddy-blocked center
      ctx.font = '600 9px "JetBrains Mono", "Cascadia Code", Consolas, monospace';
      ctx.fillStyle = 'rgba(92, 225, 230, 0.78)';
      ctx.textAlign = 'center';
      ctx.fillText('ALT PATH →', 175, 290);
      ctx.fillText('← ALT PATH', 785, 286);
    }

    // 2. Swirling moon-tide eddies
    EDDIES.forEach((eddy, idx) => {
      const spin = t * 1.4 * eddy.dir + idx;
      ctx.save();
      ctx.translate(eddy.x, eddy.y);

      for (let ring = 0; ring < 3; ring += 1) {
        const r = eddy.r * (0.35 + ring * 0.26);
        const startAng = spin + ring * 1.4;
        ctx.beginPath();
        ctx.arc(0, 0, r, startAng, startAng + Math.PI * 1.15);
        ctx.strokeStyle = ring === 2 ? 'rgba(218, 250, 246, 0.42)' : `${levelCfg.accent}88`;
        ctx.lineWidth = 1.6;
        ctx.stroke();
      }

      ctx.restore();
    });

    // 3. Visible blocked coastal path indicators during high tide
    if (isFlooded) {
      const pulse = 0.5 + 0.5 * Math.sin(t * 4.2);
      TIDAL_PATH_GATES.forEach((gate) => {
        const gx = gate.x - gate.w / 2;
        const gy = gate.y - gate.h / 2;

        ctx.fillStyle = `rgba(255, 90, 95, ${(0.18 + pulse * 0.1).toFixed(3)})`;
        ctx.strokeStyle = 'rgba(255, 90, 95, 0.85)';
        ctx.lineWidth = 1.6;
        ctx.setLineDash([6, 4]);
        ctx.beginPath();
        ctx.roundRect(gx, gy, gate.w, gate.h, 8);
        ctx.fill();
        ctx.stroke();
        ctx.setLineDash([]);

        // Warning pill
        ctx.fillStyle = 'rgba(62, 14, 18, 0.9)';
        ctx.beginPath();
        ctx.roundRect(gate.x - 42, gy - 16, 84, 15, 999);
        ctx.fill();

        ctx.font = '600 8.5px "JetBrains Mono", "Cascadia Code", Consolas, monospace';
        ctx.fillStyle = '#ffb3b5';
        ctx.textAlign = 'center';
        ctx.fillText('BLOCKED · TIDE', gate.x, gy - 5.5);
      });
    }

    ctx.restore();
  }

  Game.Tides = {
    createTideState,
    updateTides,
    drawTidesAndEddies,
  };
})(window.HalcyonGame);
