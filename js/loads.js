/**
 * js/loads.js
 * Movable coastal loads placed on the switchback paths.
 * Players can push/guide loads carefully; excessive speed or sharp impacts
 * cause tipping, while steady movement keeps stability green.
 */
window.HalcyonGame = window.HalcyonGame || {};

(function (Game) {
  'use strict';

  const { LOADS, GAME_STATES } = Game.Config;

  const LOAD_BLUEPRINTS = Object.freeze([
    Object.freeze({ id: 'LOAD-W', x: 148, y: 318, minLevel: 1 }),
    Object.freeze({ id: 'LOAD-E', x: 804, y: 298, minLevel: 1 }),
    Object.freeze({ id: 'LOAD-C', x: 312, y: 356, minLevel: 3 }),
    Object.freeze({ id: 'LOAD-N', x: 650, y: 336, minLevel: 5 }),
  ]);

  function createLoads(levelCfg) {
    const lvlId = levelCfg ? levelCfg.id : 1;
    return LOAD_BLUEPRINTS
      .filter((bp) => lvlId >= bp.minLevel)
      .map((bp) => ({
        id: bp.id,
        x: bp.x,
        y: bp.y,
        vx: 0,
        vy: 0,
        radius: LOADS.RADIUS,
        tilt: 0,          // Visual & physical lean angle (degrees)
        stability: 1.0,   // 1.0 = 100% stable, 0.0 = tipped
        isTipped: false,
        tippedTimer: 0,
        isBeingPushed: false,
      }));
  }

  function getStabilityInfo(load) {
    if (load.isTipped || load.stability <= 0.01) {
      return { key: 'tipped', label: 'TIPPED!', color: '#ff5a5f' };
    }
    if (load.stability >= 0.65) {
      return { key: 'stable', label: 'STABLE', color: '#2ee68a' };
    }
    if (load.stability >= 0.32) {
      return { key: 'caution', label: 'CAUTION', color: '#f6d28b' };
    }
    return { key: 'critical', label: 'TIPPING!', color: '#ff5a5f' };
  }

  function updateLoads(state, dt) {
    const loads = state.entities.loads;
    if (!loads || loads.length === 0 || state.phase !== GAME_STATES.PLAYING) return;

    const player = state.entities.player;

    for (let i = 0; i < loads.length; i += 1) {
      const load = loads[i];
      load.isBeingPushed = false;

      if (load.isTipped) {
        load.vx *= Math.exp(-LOADS.FRICTION * dt);
        load.vy *= Math.exp(-LOADS.FRICTION * dt);
        load.tippedTimer -= dt;
        if (load.tippedTimer <= 0) {
          load.isTipped = false;
          load.stability = 0.75;
          load.tilt = 0;
        }
        continue;
      }

      // Player pushing interaction (prevent progression when load is unstable!)
      if (player) {
        const dx = load.x - player.x;
        const dy = load.y - player.y;
        const dist = Math.hypot(dx, dy) || 0.0001;
        const contactDist = player.radius + load.radius;

        if (dist < contactDist + LOADS.PUSH_RADIUS_PAD) {
          const nx = dx / dist;
          const ny = dy / dist;

          // Push load when player moves into it (halted if unstable < 0.35)
          const pushDot = player.vx * nx + player.vy * ny;
          if (pushDot > 8 && load.stability >= 0.35) {
            load.isBeingPushed = true;
            const transfer = Math.min(LOADS.MAX_SPEED, pushDot * 0.92);
            load.vx = nx * transfer;
            load.vy = ny * transfer;

            // Separate overlap gently
            if (dist < contactDist) {
              const overlap = contactDist - dist;
              load.x += nx * overlap * 0.65;
              load.y += ny * overlap * 0.65;
              player.x -= nx * overlap * 0.35;
              player.y -= ny * overlap * 0.35;
            }
          } else if (load.stability < 0.35) {
            load.vx = 0;
            load.vy = 0;
          }
        }
      }

      // Integrate position & apply friction
      load.x += load.vx * dt;
      load.y += load.vy * dt;

      const damping = Math.exp(-LOADS.FRICTION * dt);
      load.vx *= damping;
      load.vy *= damping;
      if (Math.abs(load.vx) < 2) load.vx = 0;
      if (Math.abs(load.vy) < 2) load.vy = 0;

      // Keep load within cove bounds & out of boulders
      let hitObstacle = false;
      if (Game.Collision) {
        const report = Game.Collision.resolvePlayerEnvironment(load);
        hitObstacle = report.collided;
      }

      // Stability & tilt physics
      const speed = Math.hypot(load.vx, load.vy);
      if (speed > LOADS.SAFE_SPEED || hitObstacle) {
        const excess = Math.max(0, (speed - LOADS.SAFE_SPEED) / (LOADS.MAX_SPEED - LOADS.SAFE_SPEED));
        const drain = (excess * 0.75 + (hitObstacle ? 0.9 : 0)) * dt;
        load.stability = Math.max(0, load.stability - drain);

        const targetTilt = Math.sign(load.vx || 1) * (10 + excess * 18);
        load.tilt += (targetTilt - load.tilt) * Math.min(1, dt * 8);
      } else {
        // Steady or resting: recover stability and return upright
        load.stability = Math.min(1.0, load.stability + LOADS.RECOVERY_RATE * dt);
        const gentleLean = (load.vx / LOADS.MAX_SPEED) * 6;
        load.tilt += (gentleLean - load.tilt) * Math.min(1, dt * 6);
      }

      // Tip over if stability hits 0 or tilt exceeds threshold
      if (load.stability <= 0 || Math.abs(load.tilt) >= LOADS.TIP_TILT_DEG) {
        load.isTipped = true;
        load.tippedTimer = LOADS.TIP_RESET_TIME;
        load.stability = 0;
        load.tilt = (load.tilt >= 0 ? 1 : -1) * 34;
        load.vx = 0;
        load.vy = 0;
      }
    }
  }

  function drawLoad(ctx, load, totalTime) {
    const info = getStabilityInfo(load);
    const tiltRad = (load.tilt * Math.PI) / 180;

    ctx.save();
    ctx.translate(load.x, load.y);

    // Ground shadow
    ctx.beginPath();
    ctx.ellipse(0, 11, 18, 6.5, 0, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(2, 16, 22, 0.38)';
    ctx.fill();

    // Active push ring
    if (load.isBeingPushed && !load.isTipped) {
      const pulse = 0.5 + 0.5 * Math.sin(totalTime * 6);
      ctx.beginPath();
      ctx.ellipse(0, 8, 22 + pulse * 3, 9 + pulse * 1.5, 0, 0, Math.PI * 2);
      ctx.strokeStyle = info.color;
      ctx.lineWidth = 1.6;
      ctx.stroke();
    }

    // Crate body (tilts with load.tilt)
    ctx.save();
    ctx.rotate(tiltRad);

    const w = 26;
    const h = 22;
    ctx.fillStyle = load.isTipped ? '#5c3430' : '#7b5e43';
    ctx.strokeStyle = '#2d2116';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.roundRect(-w / 2, -h + 8, w, h, 4);
    ctx.fill();
    ctx.stroke();

    // Brass corner bands
    ctx.strokeStyle = '#d7b06d';
    ctx.lineWidth = 1.4;
    ctx.strokeRect(-w / 2 + 2.5, -h + 10.5, w - 5, h - 5);

    // Center stability indicator gem
    ctx.fillStyle = info.color;
    ctx.beginPath();
    ctx.arc(0, -h / 2 + 8, 3.6, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();

    // Floating stability bar & label above load
    const barW = 42;
    const barH = 5;
    const barY = -24;

    ctx.fillStyle = 'rgba(4, 24, 33, 0.85)';
    ctx.beginPath();
    ctx.roundRect(-barW / 2 - 2, barY - 2, barW + 4, barH + 4, 4);
    ctx.fill();

    ctx.fillStyle = info.color;
    ctx.beginPath();
    ctx.roundRect(-barW / 2, barY, barW * Math.max(0.06, load.stability), barH, 2.5);
    ctx.fill();

    if (load.isTipped || load.isBeingPushed) {
      ctx.font = '600 9px "JetBrains Mono", "Cascadia Code", Consolas, monospace';
      ctx.fillStyle = info.color;
      ctx.textAlign = 'center';
      ctx.fillText(info.label, 0, barY - 5);
    }

    ctx.restore();
  }

  Game.Loads = {
    createLoads,
    getStabilityInfo,
    updateLoads,
    drawLoad,
  };
})(window.HalcyonGame);
