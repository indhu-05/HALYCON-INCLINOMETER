/**
 * js/collision.js
 * Cove obstacle geometry, boundary checks, smooth push-out collision detection,
 * and optional wireframe debug rendering for Phase 4.
 */
window.HalcyonGame = window.HalcyonGame || {};

(function (Game) {
  'use strict';

  // Playable region inside the 960x540 sheltered cove (keeps player out of the sky)
  const WORLD_PLAY_BOUNDS = Object.freeze({
    left: 10,
    right: 950,
    top: 238,   // Far enough out to wade into the cove shallows
    bottom: 530,
  });

  // Solid circular colliders matching boulders & upper cliff shoulders in js/scenery.js
  const COVE_OBSTACLES = Object.freeze([
    // Foreground sculpted boulders
    Object.freeze({ x: 48, y: 434, r: 44, label: 'West Boulder' }),
    Object.freeze({ x: 290, y: 444, r: 25, label: 'Poolside Rock' }),
    Object.freeze({ x: 456, y: 448, r: 22, label: 'Center Stone' }),
    Object.freeze({ x: 646, y: 438, r: 27, label: 'Shelf Rock' }),
    Object.freeze({ x: 904, y: 424, r: 50, label: 'East Boulder' }),
    Object.freeze({ x: 26, y: 514, r: 46, label: 'SW Ledge' }),
    Object.freeze({ x: 926, y: 512, r: 50, label: 'SE Ledge' }),

    // Sheltering cliff shoulders framing the upper cove opening
    Object.freeze({ x: 68, y: 234, r: 78, label: 'West Cliff' }),
    Object.freeze({ x: 184, y: 260, r: 46, label: 'West Ridge' }),
    Object.freeze({ x: 892, y: 228, r: 84, label: 'East Cliff' }),
    Object.freeze({ x: 774, y: 254, r: 48, label: 'East Ridge' }),
  ]);

  // Tidepool basins matching js/scenery.js for shallow-water ripple/drag detection
  const TIDEPOOL_ZONES = Object.freeze([
    Object.freeze({ x: 162, y: 454, rx: 94, ry: 32, rot: -0.1 }),
    Object.freeze({ x: 350, y: 486, rx: 60, ry: 20, rot: 0.08 }),
    Object.freeze({ x: 742, y: 456, rx: 108, ry: 34, rot: 0.12 }),
    Object.freeze({ x: 582, y: 494, rx: 52, ry: 18, rot: -0.06 }),
  ]);

  /**
   * Returns true if (x, y) is inside the shallow cove ocean water or a tidepool.
   */
  function isPointInWater(x, y) {
    // Curved shoreline approximation matching the cove beach crescent
    const shoreY = 342 + Math.sin(((x - 480) / 480) * Math.PI * 0.5) * 6;
    if (y < shoreY) return true;

    for (let i = 0; i < TIDEPOOL_ZONES.length; i += 1) {
      const p = TIDEPOOL_ZONES[i];
      const dx = x - p.x;
      const dy = y - p.y;
      const cos = Math.cos(-p.rot);
      const sin = Math.sin(-p.rot);
      const lx = dx * cos - dy * sin;
      const ly = dx * sin + dy * cos;
      if ((lx * lx) / (p.rx * p.rx) + (ly * ly) / (p.ry * p.ry) <= 1) {
        return true;
      }
    }
    return false;
  }

  /**
   * Reusable circle-vs-circle overlap check for future collectibles & hazards.
   */
  function checkCircleOverlap(a, b) {
    const dx = a.x - b.x;
    const dy = a.y - b.y;
    const minDist = a.radius + b.radius;
    return dx * dx + dy * dy <= minDist * minDist;
  }

  /**
   * Resolves player collisions against both screen/cove bounds and solid rocks/cliffs.
   * Slides smoothly along normals rather than snagging.
   *
   * @param {Object} player
   * @param {Object} [bounds]
   * @param {Array} [obstacles]
   * @returns {Object} Collision report
   */
  function resolvePlayerEnvironment(player, bounds = WORLD_PLAY_BOUNDS, obstacles = COVE_OBSTACLES) {
    const r = player.radius;
    let collided = false;
    let hitInfo = null;

    // 1. World / cove horizon boundaries
    if (player.x - r < bounds.left) {
      player.x = bounds.left + r;
      if (player.vx < 0) player.vx = -player.vx * 0.12;
      collided = true;
      hitInfo = { type: 'BOUNDARY', label: 'West Shore Edge', x: bounds.left, y: player.y };
    } else if (player.x + r > bounds.right) {
      player.x = bounds.right - r;
      if (player.vx > 0) player.vx = -player.vx * 0.12;
      collided = true;
      hitInfo = { type: 'BOUNDARY', label: 'East Shore Edge', x: bounds.right, y: player.y };
    }

    if (player.y - r < bounds.top) {
      player.y = bounds.top + r;
      if (player.vy < 0) player.vy = -player.vy * 0.12;
      collided = true;
      hitInfo = { type: 'BOUNDARY', label: 'Deep Tide Limit', x: player.x, y: bounds.top };
    } else if (player.y + r > bounds.bottom) {
      player.y = bounds.bottom - r;
      if (player.vy > 0) player.vy = -player.vy * 0.12;
      collided = true;
      hitInfo = { type: 'BOUNDARY', label: 'Lower Ledge Edge', x: player.x, y: bounds.bottom };
    }

    // 2. Circle-vs-circle resolution against cove rocks & cliffs (2 passes for corners)
    for (let pass = 0; pass < 2; pass += 1) {
      for (let i = 0; i < obstacles.length; i += 1) {
        const obs = obstacles[i];
        const dx = player.x - obs.x;
        const dy = player.y - obs.y;
        const distSq = dx * dx + dy * dy;
        const minDist = r + obs.r;

        if (distSq < minDist * minDist) {
          const dist = Math.sqrt(distSq) || 0.0001;
          const nx = dx / dist;
          const ny = dy / dist;
          const overlap = minDist - dist;

          // Push player cleanly outside obstacle
          player.x += nx * overlap;
          player.y += ny * overlap;

          // Cancel inward velocity component so player glides smoothly around the curve
          const velDot = player.vx * nx + player.vy * ny;
          if (velDot < 0) {
            player.vx -= nx * velDot * 1.15;
            player.vy -= ny * velDot * 1.15;
          }

          collided = true;
          hitInfo = {
            type: 'OBSTACLE',
            label: obs.label,
            x: obs.x + nx * obs.r,
            y: obs.y + ny * obs.r,
          };
        }
      }
    }

    return { collided, hitInfo };
  }

  /**
   * Optional debug overlay rendered when Loop Diagnostics is toggled ON (I key).
   */
  function drawDebugColliders(ctx, player, bounds = WORLD_PLAY_BOUNDS, obstacles = COVE_OBSTACLES) {
    ctx.save();

    // Playable cove bounds
    ctx.strokeStyle = 'rgba(92, 225, 230, 0.45)';
    ctx.lineWidth = 1.25;
    ctx.setLineDash([6, 4]);
    ctx.strokeRect(
      bounds.left,
      bounds.top,
      bounds.right - bounds.left,
      bounds.bottom - bounds.top
    );
    ctx.setLineDash([]);

    // Rock & cliff obstacle colliders
    obstacles.forEach((obs) => {
      const isHit = player && player.isColliding && player.lastCollision && player.lastCollision.label === obs.label;
      ctx.beginPath();
      ctx.arc(obs.x, obs.y, obs.r, 0, Math.PI * 2);
      ctx.fillStyle = isHit ? 'rgba(255, 123, 107, 0.24)' : 'rgba(246, 210, 139, 0.08)';
      ctx.fill();
      ctx.strokeStyle = isHit ? 'rgba(255, 123, 107, 0.9)' : 'rgba(246, 210, 139, 0.45)';
      ctx.lineWidth = isHit ? 2 : 1.1;
      ctx.stroke();
    });

    // Player collider ring
    if (player) {
      ctx.beginPath();
      ctx.arc(player.x, player.y, player.radius, 0, Math.PI * 2);
      ctx.strokeStyle = player.isColliding ? '#ff7b6b' : '#4cd996';
      ctx.lineWidth = 1.8;
      ctx.stroke();
    }

    ctx.restore();
  }

  Game.Collision = {
    WORLD_PLAY_BOUNDS,
    COVE_OBSTACLES,
    TIDEPOOL_ZONES,
    isPointInWater,
    checkCircleOverlap,
    resolvePlayerEnvironment,
    drawDebugColliders,
  };
})(window.HalcyonGame);
